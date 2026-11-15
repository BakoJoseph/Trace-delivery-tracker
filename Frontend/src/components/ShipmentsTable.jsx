import { motion, useReducedMotion } from 'motion/react'
import Reveal from './Reveal'
import Icon from './Icon'

export default function ShipmentsTable({ shipments, loading = false, loadError = '', activeShipment, onSelect, onAllShipments }) {
  const reducedMotion = useReducedMotion()
  return <Reveal as="section" className="panel shipments-panel" id="shipments" delay={0.15}>
    <div className="panel-heading"><div><div className="section-kicker">KEEP AN EYE ON IT</div><h2>Your shipments <span className="heading-count">{String(shipments.length).padStart(2, '0')}</span></h2></div><button className="view-all" onClick={onAllShipments}>All shipments <Icon name="arrow" size={15}/></button></div>
    {loadError && <p className="auth-notice" role="alert">{loadError}</p>}
    {loading ? <div className="shipments-empty"><strong>Loading your shipments…</strong></div> : shipments.length ? <div className="shipment-table"><div className="table-head"><span>PACKAGE</span><span>TRACKING ID</span><span>DESTINATION</span><span>STATUS</span><span>LAST UPDATE</span></div>
      {shipments.map((shipment, index) => <motion.button key={shipment.id} className={`shipment-row ${activeShipment?.id === shipment.id ? 'row-active' : ''}`} onClick={() => onSelect(shipment)} initial={reducedMotion ? false : { opacity: 0, x: 8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 0.8, delay: reducedMotion ? 0 : index * 0.28 }} whileHover={reducedMotion ? undefined : { x: 3 }}>
        <span className="package-cell"><span className={`table-package-icon ${shipment.color}`}><Icon name={shipment.icon} size={15}/></span><strong>{shipment.name}</strong></span><span className="tracking-number">{shipment.id}</span><span className="destination-cell">{shipment.to}</span><span><span className={`table-status ${shipment.color}`}><i/>{shipment.status}</span></span><span className="update-cell">{shipment.date}</span>
      </motion.button>)}
    </div> : !loadError && <div className="shipments-empty"><div><Icon name="package" size={22}/></div><strong>No shipments yet</strong><p>Your shipments will appear here when they’re added to Trace.</p></div>}
  </Reveal>
}
