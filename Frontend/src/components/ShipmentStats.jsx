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
  return <Reveal className="stats-grid" aria-label="Shipment summary" delay={1.7}>
    {stats.map((stat) => <div className="stat-card" key={stat.label}>
      <div className="stat-top"><span>{stat.label}</span><div className={`stat-icon ${stat.color}-soft`}><Icon name={stat.icon === 'check' ? 'check' : stat.icon}/></div></div>
      <div className="stat-number">{String(stat.value).padStart(2, '0')}</div>
      <div className="stat-foot">{stat.indicator ? <><span className={`mini-indicator ${stat.indicator}`}/>{stat.detail}</> : stat.detail}</div>
    </div>)}
  </Reveal>
}
