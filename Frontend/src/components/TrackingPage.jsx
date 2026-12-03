import { lazy, Suspense, useEffect, useState } from 'react'
import Reveal from './Reveal'
import Icon from './Icon'
import TrackingOverview from './TrackingOverview'
import ActivityTimeline from './ActivityTimeline'
import { getUserMessage } from '../services/userMessages'

const ShipmentMap = lazy(() => import('./ShipmentMap'))

export default function TrackingPage({ shipment, onProgressChange, onDemoDelivered, onBack, onDetailsClick }) {
  const [demoProgress, setDemoProgress] = useState(shipment?.progress ?? 0)
  const [deliveryError, setDeliveryError] = useState('')

  useEffect(() => {
    if (!shipment) return undefined
    const initialProgress = Math.min(100, Math.max(0, shipment.progress || 0))
    setDemoProgress(initialProgress)
    if (shipment.status === 'Delivered' || shipment.status === 'Cancelled' || initialProgress >= 100) return undefined
    const scheduledToday = new Date().toISOString().slice(0, 10)
    const waitingForScheduledDate = shipment.scheduledDeliveryDate && shipment.scheduledDeliveryDate > scheduledToday
    if (waitingForScheduledDate && initialProgress >= 85) return undefined

    let frameId
    let lastUpdate = 0
    const startedAt = performance.now()
    const targetProgress = waitingForScheduledDate ? 85 : 100
    const duration = Math.max(1000, 180000 * ((targetProgress - initialProgress) / 100))
    let lastReportedProgress = Math.floor(initialProgress)
    const animate = (now) => {
      const elapsed = Math.min(1, (now - startedAt) / duration)
      if (now - lastUpdate >= 33 || elapsed === 1) {
        const currentProgress = initialProgress + ((targetProgress - initialProgress) * elapsed)
        setDemoProgress(currentProgress)
        const roundedProgress = Math.floor(currentProgress)
        if (roundedProgress !== lastReportedProgress) {
          onProgressChange?.(shipment.id, roundedProgress)
          lastReportedProgress = roundedProgress
        }
        lastUpdate = now
      }
      if (elapsed === 1 && !waitingForScheduledDate) Promise.resolve(onDemoDelivered?.(shipment.id)).catch((error) => setDeliveryError(getUserMessage(error, 'We couldn’t save the delivery update. Please try again.')))
      if (elapsed < 1) frameId = requestAnimationFrame(animate)
    }
    frameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameId)
  }, [shipment?.id, shipment?.scheduledDeliveryDate, onDemoDelivered, onProgressChange])

  const demoStatus = demoProgress >= 100 ? 'Delivered' : demoProgress >= 85 ? 'Out for delivery' : demoProgress >= 58 ? 'In transit' : demoProgress >= 25 ? 'Picked up' : 'Created'
  const trackingShipment = shipment ? { ...shipment, progress: Math.floor(demoProgress), status: shipment.status === 'Cancelled' ? 'Cancelled' : demoStatus, color: demoStatus === 'Delivered' ? 'green' : demoStatus === 'Out for delivery' ? 'orange' : 'blue' } : null

  return <div className="page-content tracking-page">
    <Reveal className="tracking-page-heading">
      <button className="tracking-back-button" type="button" onClick={onBack} aria-label="Back to overview"><Icon name="back" size={17}/></button>
      <div><h1>My package</h1><p>{shipment ? `Tracking ID · ${shipment.id}` : 'Track a shipment with your tracking number.'}</p></div>
    </Reveal>
    {deliveryError && <p className="location-message" role="alert">The demo reached its destination, but Trace could not save the delivered status: {deliveryError}</p>}
    {shipment ? <>
      <Reveal className="panel tracking-map-panel" delay={0.12}><Suspense fallback={<div className="map-loading">Preparing map…</div>}><ShipmentMap shipment={trackingShipment} progress={demoProgress}/></Suspense></Reveal>
      <section className="content-grid tracking-page-details"><TrackingOverview shipment={trackingShipment}/><ActivityTimeline shipment={trackingShipment} onDetailsClick={onDetailsClick}/></section>
    </> : <Reveal className="panel tracking-empty" delay={0.12}><div className="tracking-empty-icon"><Icon name="package" size={22}/></div><h2>No shipment selected</h2><p>Return to the dashboard and enter a tracking number to see its route.</p><button className="save-button" type="button" onClick={onBack}>Back to overview <Icon name="arrow" size={15}/></button></Reveal>}
  </div>
}
