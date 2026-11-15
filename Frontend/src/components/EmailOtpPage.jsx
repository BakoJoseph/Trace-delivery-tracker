import { useState } from 'react'
import traceLogo from '../assets/trace-logo.jpeg'
import traceTruck from '../assets/trace-truck-cutout.png'
import Icon from './Icon'
import { requestEmailCode, verifyEmailCode } from '../services/deliveryApi'

export default function EmailOtpPage({ user, onVerified, onSignOut }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('We’ll send a six-digit code to your email.')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function sendCode() {
    setBusy(true); setError('')
    try { await requestEmailCode(); setMessage(`A verification code was sent to ${user.email}. It expires in five minutes.`) }
    catch (requestError) { setError(requestError.message) }
    finally { setBusy(false) }
  }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await verifyEmailCode(code); await user.reload(); await onVerified() }
    catch (requestError) { setError(requestError.message) }
    finally { setBusy(false) }
  }

  return <div className="auth-page"><aside className="auth-story"><button className="auth-brand" type="button" aria-label="Trace"><img src={traceLogo} alt="Trace"/></button><div className="auth-story-copy"><span className="auth-overline"><i/> ACCOUNT SECURITY</span><h1>One last step<br/>to get started.</h1><p>Verify your email to keep your Trace account secure.</p></div><img className="auth-truck" src={traceTruck} alt="Trace delivery truck"/></aside><main className="auth-main"><div className="auth-topline"><span/><button className="auth-back" type="button" onClick={onSignOut}>Sign out</button></div><div className="auth-form-wrap"><div className="auth-form-mark"><Icon name="mail" size={22}/></div><div className="section-kicker">EMAIL VERIFICATION</div><h2>Check your inbox</h2><p className="auth-form-intro">{message}</p><button className="google-auth-button" type="button" onClick={sendCode} disabled={busy}>{busy ? 'Please wait…' : 'Send verification code'}</button><form className="auth-form otp-form" onSubmit={submit}><label className="auth-field"><span>6-digit verification code</span><div className="auth-input-wrap"><input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" pattern="\d{6}" maxLength={6} required/></div></label><button className="auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify email'} {!busy && <Icon name="arrow" size={18}/>}</button>{error && <p className="auth-notice" role="alert">{error}</p>}</form></div><footer className="auth-footer"><span>© 2026 Trace Delivery Tracker</span><span>Track. <b>Know.</b> Receive.</span></footer></main></div>
}
