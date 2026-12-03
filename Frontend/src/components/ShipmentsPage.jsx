import { useEffect, useState } from 'react'
import Reveal from './Reveal'
import Icon from './Icon'
import { createDelivery } from '../services/deliveryApi'
import { getUserMessage } from '../services/userMessages'

function formatPlace(properties) {
  const primary = [properties.housenumber, properties.street].filter(Boolean).join(' ')
  return [...new Set([primary || properties.name, properties.city || properties.locality || properties.district, properties.state, properties.country].filter(Boolean))].join(', ')
}

function LocationField({ id, label, value, placeholder, onChange, onUseCurrentLocation, locating }) {
  const [suggestions, setSuggestions] = useState([])
  const [suggestionError, setSuggestionError] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || value.trim().length < 3) { setSuggestions([]); setLoading(false); setSuggestionError(''); return undefined }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      setSuggestionError('')
      try {
        const params = new URLSearchParams({ q: value.trim(), limit: '6', lang: 'en' })
        const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Location lookup failed')
        const data = await response.json()
        setSuggestions((data.features || []).map((feature) => ({ label: formatPlace(feature.properties), coordinates: feature.geometry?.coordinates })).filter((place) => place.label))
        setSuggestionError('')
      } catch (error) {
        if (error.name !== 'AbortError') {
          setSuggestions([])
          setSuggestionError(getUserMessage(error, 'Location suggestions are unavailable right now. You can still type the address.'))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [value, open])

  return <div className="location-field"><div className="location-field-heading"><label htmlFor={id}>{label}</label><button className="use-current-location" type="button" onClick={onUseCurrentLocation} disabled={locating}><Icon name="locate" size={14}/>{locating ? 'Locating…' : 'Use my location'}</button></div><div className="location-input-wrap"><input id={id} required value={value} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 140)} onChange={(event) => { onChange(event.target.value, null); setOpen(true) }} placeholder={placeholder} autoComplete="off" role="combobox" aria-expanded={open && suggestions.length > 0} aria-autocomplete="list"/><span className="location-loading" aria-live="polite">{loading ? 'Searching…' : ''}</span>{open && suggestions.length > 0 && <div className="location-suggestions" role="listbox">{suggestions.map((place, index) => <button type="button" role="option" key={`${place.label}-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => { onChange(place.label, place.coordinates); setOpen(false); setSuggestions([]) }}><span className="location-suggestion-icon"><Icon name="pin" size={16}/></span><span>{place.label}</span></button>)}</div>}</div>{suggestionError && <small className="location-suggestion-error" role="status">{suggestionError}</small>}</div>
}

export default function ShipmentsPage({ shipments, loading = false, loadError = '', onCreated, onTrack, onShare, onRevokeShare, onRespondToReschedule }) {
  const [form, setForm] = useState({ senderName: '', recipientName: '', recipientEmail: '', pickupAddress: '', dropoffAddress: '', pickupLatitude: null, pickupLongitude: null, dropoffLatitude: null, dropoffLongitude: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [createdId, setCreatedId] = useState('')
  const [shareDetails, setShareDetails] = useState(null)
  const [shareError, setShareError] = useState('')
  const [copied, setCopied] = useState('')
  const [locatingField, setLocatingField] = useState('')
  const [locationMessage, setLocationMessage] = useState('')
  const [actionBusy, setActionBusy] = useState('')

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateLocation(field, value, coordinates) {
    const prefix = field === 'pickupAddress' ? 'pickup' : 'dropoff'
    setForm((current) => ({ ...current, [field]: value, [`${prefix}Longitude`]: coordinates?.[0] ?? null, [`${prefix}Latitude`]: coordinates?.[1] ?? null }))
  }

  async function useCurrentLocation(field) {
    setLocatingField(field)
    setLocationMessage('')
    try {
      if (!navigator.geolocation) throw new Error('This browser does not support location access.')
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }))
      const { latitude, longitude } = position.coords
      const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: 'en' })
      const response = await fetch(`https://photon.komoot.io/reverse?${params}`)
      if (!response.ok) throw new Error('Could not find a street address for this location.')
      const data = await response.json()
      const feature = data.features?.[0]
      const address = feature ? formatPlace(feature.properties) : ''
      if (!address) throw new Error('Could not find a street address for this location. Type it in instead.')
      updateLocation(field, address, [longitude, latitude])
      setLocationMessage(`${field === 'pickupAddress' ? 'Pickup' : 'Delivery'} address filled from your current location.`)
    } catch (error) {
      const permissionMessage = error?.code === 1 ? 'Allow location access in your browser, then try again.' : error?.code === 3 ? 'Location lookup timed out. Try again or enter the address manually.' : getUserMessage(error, 'We couldn’t get your location. Enter the address manually or try again.')
      setLocationMessage(permissionMessage)
    } finally {
      setLocatingField('')
    }
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setCreatedId('')
    setShareDetails(null)
    try {
      const delivery = await createDelivery(form)
      setCreatedId(delivery.trackingId)
      setShareDetails({ trackingId: delivery.trackingId, url: `${window.location.origin}/share/${delivery.shareToken}`, code: delivery.recipientConfirmationCode })
      setForm({ senderName: '', recipientName: '', recipientEmail: '', pickupAddress: '', dropoffAddress: '', pickupLatitude: null, pickupLongitude: null, dropoffLatitude: null, dropoffLongitude: null })
      await onCreated()
    } catch (requestError) {
      setError(getUserMessage(requestError, 'We couldn’t create this shipment. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function revealShare(trackingId) {
    setActionBusy(`${trackingId}:share`)
    setShareError('')
    setCopied('')
    try {
      const currentToken = shipments.find((shipment) => shipment.trackingId === trackingId)?.shareToken
      const result = await onShare(trackingId)
      if (currentToken && result.shareToken === currentToken) {
        throw new Error('The backend returned the existing link instead of refreshing it. Restart the Spring Boot backend, then try again.')
      }
      setShareDetails({ trackingId, url: `${window.location.origin}/share/${result.shareToken}`, code: result.recipientConfirmationCode })
      setCopied(currentToken ? 'Recipient link refreshed; the previous link is invalid.' : 'Recipient link created.')
    } catch (requestError) {
      setShareError(getUserMessage(requestError, 'We couldn’t create a private tracking link. Please try again.'))
    } finally { setActionBusy('') }
  }

  async function revokeShare(trackingId) {
    setActionBusy(`${trackingId}:revoke`)
    setShareError('')
    try {
      await onRevokeShare(trackingId)
      if (shareDetails?.trackingId === trackingId) setShareDetails(null)
      setCopied('Private recipient link revoked')
    } catch (requestError) {
      setShareError(getUserMessage(requestError, 'We couldn’t revoke the recipient link. Please try again.'))
    } finally { setActionBusy('') }
  }

  async function decideReschedule(trackingId, approve) {
    setActionBusy(`${trackingId}:reschedule`)
    setShareError('')
    try {
      await onRespondToReschedule(trackingId, approve)
      setCopied(approve ? 'New delivery date approved' : 'Delivery date request declined')
    } catch (requestError) {
      setShareError(getUserMessage(requestError, 'We couldn’t update the delivery date request. Please try again.'))
    } finally { setActionBusy('') }
  }

  async function copyValue(value, label) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(`${label} copied`)
    } catch {
      setShareError('We couldn’t copy that value. Please select and copy it manually.')
    }
  }

  return <div className="page-content shipments-page">
    <Reveal className="page-intro"><div><div className="section-kicker">DELIVERY WORKSPACE</div><h1>My Shipments</h1><p>Create a shipment and use its tracking ID to follow it.</p></div></Reveal>
    <Reveal className="panel create-shipment-panel" delay={0.12}>
      <div className="settings-section-heading"><div className="settings-section-icon"><Icon name="package" size={18}/></div><div><h2>Ship a product</h2><p>Add pickup and delivery details to create a tracking ID.</p></div></div>
      <form className="create-shipment-form" onSubmit={submit}>
        <label>Sender name<input required value={form.senderName} onChange={(event) => update('senderName', event.target.value)} placeholder="Person sending the package"/></label>
        <label>Recipient name<input required value={form.recipientName} onChange={(event) => update('recipientName', event.target.value)} placeholder="Person receiving the package"/></label>
        <label className="recipient-email-field">Recipient email<input required type="email" value={form.recipientEmail} onChange={(event) => update('recipientEmail', event.target.value)} placeholder="recipient@example.com"/><small>We’ll email delivery updates at pickup, out for delivery, and delivery.</small></label>
        <LocationField id="pickup-address" label="Pickup address" value={form.pickupAddress} onChange={(value, coords) => updateLocation('pickupAddress', value, coords)} onUseCurrentLocation={() => useCurrentLocation('pickupAddress')} locating={locatingField === 'pickupAddress'} placeholder="Start typing an address or place"/>
        <LocationField id="delivery-address" label="Delivery address" value={form.dropoffAddress} onChange={(value, coords) => updateLocation('dropoffAddress', value, coords)} onUseCurrentLocation={() => useCurrentLocation('dropoffAddress')} locating={locatingField === 'dropoffAddress'} placeholder="Start typing an address or place"/>
        {locationMessage && <p className="shipment-location-notice" role="status">{locationMessage}</p>}
        {error && <p className="auth-notice" role="alert">{error}</p>}
        {createdId && <div className="created-tracking-id" role="status"><span>Shipment created · tracking ID</span><strong>{createdId}</strong><button type="button" onClick={() => onTrack(createdId)}>Track this shipment <Icon name="arrow" size={15}/></button></div>}
        <button className="save-button" type="submit" disabled={busy}>{busy ? 'Creating shipment…' : 'Create shipment'} {!busy && <Icon name="arrow" size={15}/>}</button>
      </form>
    </Reveal>
    <Reveal className="panel shipments-panel shipments-list-panel" delay={0.24}>
      <div className="panel-heading"><div><div className="section-kicker">YOUR DELIVERIES</div><h2>Shipment history <span className="heading-count">{String(shipments.length).padStart(2, '0')}</span></h2></div></div>
      {loadError && <p className="auth-notice" role="alert">{loadError}</p>}
      {shareError && <p className="auth-notice" role="alert">{shareError}</p>}
      {copied && <p className="share-copied" role="status">{copied}</p>}
      {loading ? <div className="shipments-empty"><strong>Loading your shipments…</strong></div> : shipments.length ? <div className="account-shipment-list">{shipments.map((shipment) => <article key={shipment.id} className="account-shipment-row"><div className={`table-package-icon ${shipment.color}`}><Icon name="package" size={16}/></div><div className="account-shipment-info"><strong>{shipment.recipientName || 'Package'}</strong><span>{shipment.trackingId} · {shipment.status}</span><small>{shipment.pickupAddress} → {shipment.dropoffAddress}</small>{shipment.rescheduleRequest?.status === 'PENDING' && <div className="reschedule-owner-request"><strong>Date change requested: {shipment.rescheduleRequest.requestedDate}</strong>{shipment.rescheduleRequest.note && <span>{shipment.rescheduleRequest.note}</span>}<div><button type="button" disabled={!!actionBusy} onClick={() => decideReschedule(shipment.trackingId, true)}>Approve</button><button type="button" disabled={!!actionBusy} onClick={() => decideReschedule(shipment.trackingId, false)}>Decline</button></div></div>}{shipment.scheduledDeliveryDate && <small className="scheduled-delivery-date">Scheduled delivery: {shipment.scheduledDeliveryDate}</small>}</div><button className="shipment-icon-action" type="button" data-tooltip="Track shipment" aria-label="Track shipment" onClick={() => onTrack(shipment.trackingId)}><Icon name="trackChanges" size={19}/></button><button className="shipment-icon-action" type="button" data-tooltip={shipment.shareToken ? 'Refresh recipient link' : 'Create recipient link'} aria-label={shipment.shareToken ? 'Refresh recipient link' : 'Create recipient link'} disabled={!!actionBusy} onClick={() => revealShare(shipment.trackingId)}><Icon name={shipment.shareToken ? 'refreshLine' : 'link'} size={19}/></button>{shipment.shareToken && <button className="shipment-icon-action is-danger" type="button" data-tooltip="Revoke recipient link" aria-label="Revoke recipient link" disabled={!!actionBusy} onClick={() => revokeShare(shipment.trackingId)}><Icon name="linkSlash" size={19}/></button>}</article>)}</div> : !loadError && <div className="shipments-empty"><div><Icon name="package" size={22}/></div><strong>No shipments yet</strong><p>Create your first delivery using the form above.</p></div>}
      {shareDetails && <div className="created-tracking-id recipient-share-details" role="status"><div className="recipient-share-value"><span>Private tracking link · {shareDetails.trackingId}</span><strong>{shareDetails.url}</strong></div><button type="button" onClick={() => copyValue(shareDetails.url, 'Link')}>Copy link</button><div className="recipient-share-value"><span>Recipient confirmation code</span><strong className="confirmation-code">{shareDetails.code}</strong></div><button type="button" onClick={() => copyValue(shareDetails.code, 'Code')}>Copy code</button><small>Share the link and code with the recipient.</small></div>}
    </Reveal>
  </div>
}
