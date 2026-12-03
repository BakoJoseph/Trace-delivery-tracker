import Reveal from './Reveal'
import Icon from './Icon'

export default function ShipmentStats({ shipments = [] }) {
  const activeCount = shipments.filter((shipment) => !['Delivered', 'Cancelled'].includes(shipment.status)).length
  const outForDeliveryCount = shipments.filter((shipment) => shipment.status === 'Out for delivery').length
  const deliveredCount = shipments.filter((shipment) => shipment.status === 'Delivered').length
  const stats = [
    { label: 'ACTIVE SHIPMENTS', value: activeCount, detail: activeCount ? 'All packages on the move' : 'No active shipments', icon: 'box', color: 'blue', indicator: 'blue-indicator' },
    { label: 'OUT FOR DELIVERY', value: outForDeliveryCount, detail: outForDeliveryCount ? 'Expected to arrive today' : 'Nothing out for delivery', icon: 'pin', color: 'orange', indicator: 'orange-indicator' },
    { label: 'DELIVERED THIS MONTH', value: deliveredCount, detail: 'Delivered shipments', icon: 'check', color: 'green' },
  ]
  return <div className="stats-grid" aria-label="Shipment summary">
    {stats.map((stat, index) => <Reveal as="article" className="stat-card" key={stat.label} direction={index === 0 ? 'left' : index === 1 ? 'top' : 'right'} delay={1.12 + index * 0.14}>
      <div className="stat-top"><span>{stat.label}</span><div className={`stat-icon ${stat.color}-soft`}><Icon name={stat.icon === 'check' ? 'check' : stat.icon}/></div></div>
      <div className="stat-number">{String(stat.value).padStart(2, '0')}</div>
      <div className="stat-foot">{stat.indicator ? <><span className={`mini-indicator ${stat.indicator}`}/>{stat.detail}</> : stat.detail}</div>
    </Reveal>)}
  </div>
}
