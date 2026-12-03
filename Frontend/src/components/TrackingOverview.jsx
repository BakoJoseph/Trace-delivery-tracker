import Reveal from './Reveal'
import Icon from './Icon'
import { formatDeliveryEstimate } from '../services/deliveryEta'

export default function TrackingOverview({ shipment }) {
  const heading = shipment?.status === 'Delivered' ? 'Delivered successfully' : shipment?.status === 'Created' ? 'Shipment created' : shipment?.status === 'Cancelled' ? 'Shipment cancelled' : 'On the way to you'
  return <Reveal as="article" className="panel tracking-panel" direction="bottom" delay={0.12}>
    <div className="panel-heading"><div><div className="section-kicker">LATEST UPDATE</div><h2>{heading}</h2></div><span className={`status-pill ${shipment?.color || 'muted'}`}><span/> {shipment?.status || 'No shipment selected'}</span></div>
    {shipment ? <>
      <div className="shipment-intro"><div className={`shipment-icon ${shipment.color}`}><Icon name={shipment.icon}/></div><div><strong>{shipment.name}</strong><span>Tracking ID <b>{shipment.id}</b></span></div></div>
      <div className="route"><div className="route-point"><span className="point start-point"/><div><strong>{shipment.from}</strong><small>Origin</small></div></div><div className="route-line"><span className="route-fill" style={{ width: `${shipment.progress}%` }}/><span className={`route-truck ${shipment.status === 'Delivered' ? 'route-truck-delivered' : ''}`} style={{ '--route-progress': `${Math.min(100, Math.max(0, shipment.progress))}%` }}><Icon name={shipment.status === 'Delivered' ? 'check' : 'truck'} size={12}/></span></div><div className="route-point destination"><span className="point end-point"/><div><strong>{shipment.to}</strong><small>Destination</small></div></div></div>
      <div className="progress-area"><div className="progress-caption"><span>DELIVERY PROGRESS</span><strong>{shipment.progress}%</strong></div><div className="progress-track"><span style={{ width: `${shipment.progress}%` }}/></div><div className="estimate"><span>Estimated delivery</span><strong>{formatDeliveryEstimate(shipment)}</strong></div></div>
    </> : <div className="empty-state">Search for one of your packages to see its delivery progress.</div>}
  </Reveal>
}
