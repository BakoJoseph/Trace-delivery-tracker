import { useCallback, useEffect, useRef, useState } from 'react'
import traceLogo from '../assets/trace-mark-dark.png'
import traceText from '../assets/trace-wordmark-dark.png'
import Icon from './Icon'
import { requestEmailCode, verifyEmailCode } from '../services/deliveryApi'
import { getUserMessage } from '../services/userMessages'
import WorldMapArtwork from './WorldMapArtwork'

export default function EmailOtpPage({ user, onVerified, onSignOut }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('We’ll send a six-digit code to your email.')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const requestedOnEntry = useRef(false)

  const sendCode = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      await requestEmailCode()
      setMessage(`A six-digit sign-in code was sent to ${user.email}. It expires in five minutes.`)
      setResendIn(60)
    } catch (requestError) {
      if (/wait a minute/i.test(requestError.message)) {
        setMessage(`A code was sent recently to ${user.email}. Use the latest code in your inbox; it expires five minutes after it was sent.`)
        setResendIn(60)
      } else {
        setError(getUserMessage(requestError, 'We couldn’t send your code. Please try again.'))
      }
    } finally {
      setBusy(false)
    }
  }, [user.email])

  useEffect(() => {
    if (requestedOnEntry.current) return
    requestedOnEntry.current = true
    sendCode()
  }, [sendCode])

  useEffect(() => {
    if (!resendIn) return undefined
    const timer = window.setInterval(() => setResendIn((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [resendIn])

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await verifyEmailCode(code); await user.reload(); await onVerified() }
    catch (requestError) { setError(getUserMessage(requestError, 'We couldn’t verify that code. Check it and try again.')) }
    finally { setBusy(false) }
  }

  return <div className="auth-page"><aside className="auth-story"><button className="auth-brand" type="button" aria-label="Trace"><img className="auth-brand-mark" src={traceLogo} alt="" aria-hidden="true"/><img className="auth-brand-text" src={traceText} alt="Trace"/></button><div className="auth-story-copy"><span className="auth-overline"><i/> ACCOUNT SECURITY</span><h1>One more step<br/>to sign in.</h1><p>Confirm it’s you with a one-time code sent to your email.</p></div><div className="auth-map-scene"><WorldMapArtwork isDark/></div></aside><main className="auth-main"><div className="auth-topline"><span/><button className="auth-back" type="button" onClick={onSignOut}>Sign out</button></div><div className="auth-form-wrap"><div className="auth-form-mark"><Icon name="mail" size={22}/></div><div className="section-kicker">SIGN-IN VERIFICATION</div><h2>Check your inbox</h2><p className="auth-form-intro">{message}</p><button className="google-auth-button" type="button" onClick={sendCode} disabled={busy || resendIn > 0}>{busy ? 'Sending code…' : resendIn ? `Resend code in ${resendIn}s` : 'Resend verification code'}</button><form className="auth-form otp-form" onSubmit={submit}><label className="auth-field"><span>6-digit verification code</span><div className="auth-input-wrap"><input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" pattern="\d{6}" maxLength={6} required/></div></label><button className="auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and continue'} {!busy && <Icon name="arrow" size={18}/>}</button>{error && <p className="auth-notice" role="alert">{error}</p>}</form></div><footer className="auth-footer"><span>© 2026 Trace Delivery Tracker</span><span>Track. <b>Know.</b> Receive.</span></footer></main></div>
}
