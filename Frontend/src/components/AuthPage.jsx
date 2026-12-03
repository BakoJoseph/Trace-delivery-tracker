import { useState } from 'react'
import traceLogo from '../assets/trace-mark-dark.png'
import traceLogoOnLight from '../assets/trace-mark-light.png'
import traceText from '../assets/trace-wordmark-dark.png'
import Icon from './Icon'
import { getUserMessage } from '../services/userMessages'
import WorldMapArtwork from './WorldMapArtwork'

export default function AuthPage({ mode, onModeChange, onBack, onEmailSubmit, onGoogleSubmit, authConfigured = false }) {
  const isSignup = mode === 'Create account'
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)

  function describeAuthError(error) {
    const messages = {
      'auth/email-already-in-use': 'An account already exists for this email. Try signing in instead.',
      'auth/invalid-credential': 'That email and password combination was not recognized.',
      'auth/invalid-email': 'Enter a valid email address and try again.',
      'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
      'auth/popup-closed-by-user': 'The Google sign-in window was closed before finishing.',
      'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
      'auth/cancelled-popup-request': 'Another sign-in window is already open. Finish or close it, then try again.',
      'auth/operation-not-allowed': 'Google sign-in isn’t available right now. Try signing in with your email instead.',
      'auth/unauthorized-domain': 'Google sign-in isn’t available from this site yet. Try email sign-in or contact the site administrator.',
      'auth/invalid-api-key': 'Sign-in is temporarily unavailable. Please try again later.',
      'auth/network-request-failed': 'We couldn’t reach the sign-in service. Check your connection and try again.',
      'auth/internal-error': 'We couldn’t complete Google sign-in. Try again or use email sign-in.',
      'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
    }
    return messages[error?.code] || getUserMessage(error, 'We couldn’t complete sign-in. Please check your details and try again.')
  }

  async function submitForm(event) {
    event.preventDefault()
    if (isSignup && password !== confirmPassword) {
      setNotice('Those passwords don’t match yet. Please check and try again.')
      return
    }
    setBusy(true)
    setNotice('')
    const formData = new FormData(event.currentTarget)
    try {
      await onEmailSubmit({ mode, name: formData.get('name') || '', email: formData.get('email'), password })
    } catch (error) {
      setNotice(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleSignIn() {
    setBusy(true)
    setNotice('')
    try {
      await onGoogleSubmit()
    } catch (error) {
      setNotice(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  return <div className="auth-page">
    <aside className="auth-story">
      <button className="auth-brand" type="button" onClick={onBack} aria-label="Trace home"><img className="auth-brand-mark" src={traceLogo} alt="" aria-hidden="true"/><img className="auth-brand-text" src={traceText} alt="Trace"/></button>
      <div className="auth-story-copy"><span className="auth-overline"><i/> DELIVERY, MADE VISIBLE</span><h1>Know where<br/>your package is.</h1><p>Every shipment update, in one clear place. Track. Know. Receive.</p></div>
      <div className="auth-map-scene"><WorldMapArtwork isDark/></div>
      <div className="auth-story-footer"><span>Real-time tracking</span><span>Fast deliveries</span><span>On-time updates</span></div>
    </aside>

    <main className="auth-main">
      <div className="auth-topline"><span/><div className="auth-switch-copy">{isSignup ? 'Already have an account?' : 'New to Trace?'} <button type="button" onClick={() => { setNotice(''); onModeChange(isSignup ? 'Sign in' : 'Create account') }}>{isSignup ? 'Sign in' : 'Create account'}</button></div></div>

      <div className="auth-form-wrap">
        <div className="auth-form-mark"><img src={traceLogoOnLight} alt="Trace logo"/></div>
        <div className="section-kicker">YOUR TRACE ACCOUNT</div>
        <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
        <p className="auth-form-intro">{isSignup ? 'A clearer view of every delivery starts here.' : 'Sign in to keep your deliveries in view.'}</p>
        {!authConfigured && <p className="auth-config-notice" role="status">Connect your Firebase web app settings in <code>.env.local</code> to enable sign-in.</p>}
        <button className="google-auth-button" type="button" onClick={handleGoogleSignIn} disabled={!authConfigured || busy}><Icon name="google" size={19}/><span>{busy ? 'Connecting…' : 'Continue with Google'}</span></button>
        <div className="auth-divider"><span>or continue with email</span></div>
        <form className="auth-form" onSubmit={submitForm}>
          {isSignup && <label className="auth-field"><span>Full name</span><div className="auth-input-wrap"><Icon name="user" size={17}/><input name="name" type="text" placeholder="Your name" autoComplete="name" required/></div></label>}
          <label className="auth-field"><span>Email address</span><div className="auth-input-wrap"><Icon name="mail" size={17}/><input name="email" type="email" placeholder="you@example.com" autoComplete="email" required/></div></label>
          <label className="auth-field"><span>Password</span><div className="auth-input-wrap"><Icon name="lock" size={17}/><input name="password" type={showPassword ? 'text' : 'password'} placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'} autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={isSignup ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required/><button className="password-visibility" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((current) => !current)}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={17}/></button></div></label>
          {isSignup && <label className="auth-field"><span>Confirm password</span><div className="auth-input-wrap"><Icon name="lock" size={17}/><input name="confirmPassword" type={showPassword ? 'text' : 'password'} placeholder="Enter your password again" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required/></div></label>}
          {isSignup ? <label className="auth-terms"><input type="checkbox" required/><span>I agree to the <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</span></label> : <div className="auth-options"><label><input type="checkbox"/><span>Remember me</span></label><button type="button" onClick={() => setNotice('Password recovery will be available when authentication is connected.')}>Forgot password?</button></div>}
          <button className="auth-submit" type="submit" disabled={!authConfigured || busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'} {!busy && <Icon name="arrow" size={18}/>}</button>
          {notice && <p className="auth-notice" role="status">{notice}</p>}
        </form>
        <div className="auth-safe-note"><span><Icon name="check" size={14}/></span>Your delivery details stay protected.</div>
      </div>
      <footer className="auth-footer"><span>© 2026 Trace Delivery Tracker</span><span>Track. <b>Know.</b> Receive.</span></footer>
    </main>
  </div>
}
