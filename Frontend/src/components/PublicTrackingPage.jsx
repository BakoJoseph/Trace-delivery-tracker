import { useEffect, useState } from 'react'
import traceMarkLight from '../assets/trace-mark-light.png'
import traceMarkDark from '../assets/trace-mark-dark.png'
import traceWordmarkLight from '../assets/trace-wordmark-light.png'
import traceWordmarkDark from '../assets/trace-wordmark-dark.png'
import Icon from './Icon'
import { formatDeliveryEstimate } from '../services/deliveryEta'
import { confirmPublicReceipt, fetchPublicTracking, requestPublicReschedule } from '../services/deliveryApi'
import { getUserMessage } from '../services/userMessages'

const statusCopy = {
  CREATED: ['Shipment created', 'The sender has prepared your package.'],
  PICKED_UP: ['Picked up', 'The package has been collected from the sender.'],
  IN_TRANSIT: ['In transit', 'The package is moving between delivery hubs.'],
  OUT_FOR_DELIVERY: ['Out for delivery', 'The package is on its final delivery leg.'],
  DELIVERED: ['Delivered', 'The package has reached its destination.'],
  CANCELLED: ['Cancelled', 'This delivery has been cancelled.'],
}

function formatDate(value) {
  if (!value) return 'Update recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export default function PublicTrackingPage({ token, isDark, onThemeToggle }) {
  const [delivery, setDelivery] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmationMessage, setConfirmationMessage] = useState('')
  const [confirmationError, setConfirmationError] = useState('')
  const [requestedDate, setRequestedDate] = useState('')
  const [rescheduleNote, setRescheduleNote] = useState('')
  const [rescheduleBusy, setRescheduleBusy] = useState(false)
  const [rescheduleError, setRescheduleError] = useState('')
  const [rescheduleMessage, setRescheduleMessage] = useState('')

  async function refresh() {
    setError('')
    try {
      setDelivery(await fetchPublicTracking(token))
    } catch (requestError) {
      setError(getUserMessage(requestError, 'We couldn’t load this tracking link. Check the link and try again.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    const load = async () => {
      try {
        const result = await fetchPublicTracking(token)
        if (mounted) { setDelivery(result); setError('') }
      } catch (requestError) {
        if (mounted) setError(getUserMessage(requestError, 'We couldn’t load this tracking link. Check the link and try again.'))
      } finally {
        if (mounted) setLoading(false)
      }
    }
    load()
    const interval = window.setInterval(load, 30000)
    return () => { mounted = false; window.clearInterval(interval) }
  }, [token])

  async function submitConfirmation(event) {
    event.preventDefault()
    setConfirming(true)
    setConfirmationError('')
    setConfirmationMessage('')
    try {
      await confirmPublicReceipt(token, code)
      setConfirmationMessage('Thank you. Your receipt has been confirmed.')
      setCode('')
      await refresh()
    } catch (requestError) {
      setConfirmationError(getUserMessage(requestError, 'We couldn’t confirm receipt. Check the code and try again.'))
    } finally {
      setConfirming(false)
    }
  }

  async function submitReschedule(event) {
    event.preventDefault()
    setRescheduleBusy(true)
    setRescheduleError('')
    setRescheduleMessage('')
    try {
      await requestPublicReschedule(token, requestedDate, rescheduleNote)
      setRescheduleMessage('Your request was sent to the sender for approval.')
      setRequestedDate('')
      setRescheduleNote('')
      await refresh()
    } catch (requestError) {
      setRescheduleError(getUserMessage(requestError, 'We couldn’t request another delivery date. Please try again.'))
    } finally { setRescheduleBusy(false) }
  }

  const [statusTitle, statusDescription] = statusCopy[delivery?.status] || ['Delivery update', 'Your delivery status has been updated.']
  const events = [...(delivery?.events || [])].sort((left, right) => new Date(right.time) - new Date(left.time))
  const progress = Math.max(0, Math.min(100, Number(delivery?.progress || 0)))

  return <main className={`public-tracking-page ${isDark ? 'theme-dark' : 'theme-light'}`}>
    <header className="public-tracking-header">
      <div className="public-brand"><img className="public-brand-mark-image" src={isDark ? traceMarkDark : traceMarkLight} alt="" aria-hidden="true"/><img className="public-brand-text-image" src={isDark ? traceWordmarkDark : traceWordmarkLight} alt="Trace"/><small>DELIVERY TRACKER</small></div>
      <div className="public-header-actions"><span className="private-link-label"><Icon name="lock" size={13}/> PRIVATE TRACKING</span><button className="theme-toggle" type="button" onClick={onThemeToggle} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}><Icon name={isDark ? 'light' : 'dark'} size={20}/></button></div>
    </header>

    <div className="public-tracking-content">
      {loading ? <section className="public-state-card"><div className="public-loader"/><h1>Loading your tracking page</h1><p>Getting the latest delivery checkpoints…</p></section> : error ? <section className="public-state-card"><div className="public-state-icon error"><Icon name="package" size={23}/></div><h1>Tracking link unavailable</h1><p>{error}</p><button className="public-primary-button" type="button" onClick={refresh}>Try again</button></section> : delivery && <>
        <section className="public-intro">
          <div className="public-eyebrow"><span className="public-live-dot"/> DELIVERY STATUS</div>
          <h1>{delivery.recipientName ? `Package for ${delivery.recipientName}` : 'Your package'}</h1>
          <p>Tracking ID <strong>{delivery.trackingId}</strong></p>
        </section>

        <section className="public-status-card">
          <div className="public-status-heading"><div className={`public-status-icon ${delivery.status === 'DELIVERED' ? 'is-delivered' : ''}`}><Icon name={delivery.status === 'DELIVERED' ? 'check' : 'package'} size={22}/></div><div><span>LAST CHECKPOINT</span><h2>{statusTitle}</h2><p>{statusDescription}</p></div><button className="public-refresh-button" type="button" onClick={refresh} aria-label="Refresh delivery status"><Icon name="refresh" size={17}/></button></div>
          <div className="public-progress-meta"><span>Delivery progress</span><strong>{Math.floor(progress)}%</strong></div>
          <div className="public-progress-track"><span style={{ width: `${progress}%` }}/></div>
          <div className="public-eta-row"><span>Estimated delivery</span><strong>{formatDeliveryEstimate(delivery)}</strong></div>
          <div className="public-route-labels"><span><i/>{delivery.pickupAddress || 'Pickup point'}</span><span><i/>{delivery.dropoffAddress || 'Destination'}</span></div>
          <p className="public-gps-note"><Icon name="locate" size={15}/> Live driver GPS is a work in progress. This page updates at delivery checkpoints.</p>
        </section>

        <div className="public-tracking-grid">
          <section className="public-panel public-checkpoints"><div className="public-panel-heading"><div><span>CHAIN OF CUSTODY</span><h2>Delivery checkpoints</h2></div><span className="public-event-count">{events.length}</span></div>
            {events.length ? <ol className="public-event-list">{events.map((event, index) => <li className={index === 0 ? 'is-current' : ''} key={`${event.type}-${event.time}`}><span className="public-event-marker"><Icon name={event.type === 'DELIVERED' || event.type === 'RECEIVED' ? 'check' : event.type === 'CREATED' ? 'package' : 'truck'} size={14}/></span><div><h3>{event.title}</h3><p>{event.description}</p><time>{formatDate(event.time)}</time></div></li>)}</ol> : <p className="public-muted">No checkpoints have been recorded yet.</p>}
          </section>

          <aside className="public-side-column">
            <section className="public-panel public-route-card"><div className="public-panel-heading"><div><span>ROUTE DETAILS</span><h2>Your delivery route</h2></div><Icon name="navigation" size={19}/></div><div className="public-address-row"><span className="public-address-dot pickup"/><div><small>PICKUP</small><p>{delivery.pickupAddress || 'Pickup details unavailable'}</p></div></div><div className="public-address-connector"/><div className="public-address-row"><span className="public-address-dot destination"/><div><small>DELIVERY TO</small><p>{delivery.dropoffAddress || 'Destination details unavailable'}</p></div></div></section>

            <section className="public-panel public-reschedule-card"><div className="public-panel-heading"><div><span>DELIVERY OPTIONS</span><h2>Request another day</h2></div><Icon name="calendar" size={19}/></div>{delivery.scheduledDeliveryDate && <p className="public-scheduled-date">Scheduled delivery: <strong>{delivery.scheduledDeliveryDate}</strong></p>}{delivery.rescheduleRequest?.status === 'PENDING' ? <div className="public-reschedule-state"><strong>Request awaiting approval</strong><p>You requested {delivery.rescheduleRequest.requestedDate}. The sender will review it.</p></div> : delivery.rescheduleRequest?.status === 'APPROVED' ? <div className="public-reschedule-state"><strong>New date approved</strong><p>Your delivery is scheduled for {delivery.scheduledDeliveryDate || delivery.rescheduleRequest.requestedDate}.</p></div> : delivery.rescheduleRequest?.status === 'DECLINED' ? <div className="public-reschedule-state"><strong>Previous request declined</strong><p>You can send another date request below.</p></div> : null}{delivery.status === 'DELIVERED' || delivery.status === 'CANCELLED' ? <p className="public-confirm-disabled">Date changes are unavailable for this delivery.</p> : delivery.rescheduleRequest?.status === 'PENDING' ? null : <form className="public-reschedule-form" onSubmit={submitReschedule}><p>Choose a date and the sender will confirm the change.</p><label htmlFor="reschedule-date">Preferred delivery date</label><input id="reschedule-date" type="date" value={requestedDate} onChange={(event) => setRequestedDate(event.target.value)} min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} max={new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10)} required/><label htmlFor="reschedule-note">Note <span>(optional)</span></label><textarea id="reschedule-note" rows="2" maxLength={240} value={rescheduleNote} onChange={(event) => setRescheduleNote(event.target.value)} placeholder="Add a helpful detail for the sender"/><button className="public-primary-button" type="submit" disabled={rescheduleBusy || !requestedDate}>{rescheduleBusy ? 'Sending request…' : 'Request this date'} <Icon name="arrow" size={16}/></button>{rescheduleError && <p className="public-form-error" role="alert">{rescheduleError}</p>}{rescheduleMessage && <p className="public-form-success" role="status">{rescheduleMessage}</p>}</form>}
            </section>

            <section className="public-panel public-confirmation-card"><div className="public-panel-heading"><div><span>SECURE HANDOFF</span><h2>Confirm receipt</h2></div><span className="public-confirmation-badge"><Icon name="lock" size={15}/></span></div>
              {delivery.recipientConfirmed ? <div className="public-confirmed-state"><span><Icon name="check" size={19}/></span><strong>Receipt confirmed</strong><p>Thanks for confirming this handoff.</p>{delivery.receivedAt && <small>{formatDate(delivery.receivedAt)}</small>}</div> : delivery.status !== 'DELIVERED' ? <div className="public-confirm-disabled"><p>When your package is marked delivered, enter the six-digit code from the sender to confirm it arrived.</p><span><Icon name="lock" size={14}/> Available after delivery</span></div> : <form className="public-confirm-form" onSubmit={submitConfirmation}><p>Enter the six-digit code the sender shared with you.</p><label htmlFor="receipt-code">Recipient confirmation code</label><input id="receipt-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="000000" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required/><button className="public-primary-button" type="submit" disabled={confirming || code.length !== 6}>{confirming ? 'Confirming…' : 'Confirm delivery'} <Icon name="arrow" size={16}/></button>{confirmationError && <p className="public-form-error" role="alert">{confirmationError}</p>}{confirmationMessage && <p className="public-form-success" role="status">{confirmationMessage}</p>}</form>}
            </section>
          </aside>
        </div>
      </>}
      <footer className="public-tracking-footer"><span>Trace · Track. Know. Receive.</span><span>Private link for this delivery</span></footer>
    </div>
  </main>
}
