import Reveal from './Reveal'
import Icon from './Icon'

export default function ActivityTimeline({ shipment, onDetailsClick }) {
  const events = shipment?.events?.length ? [...shipment.events].sort((left, right) => new Date(right.time) - new Date(left.time)) : []
  return <Reveal as="article" className="panel timeline-panel" direction="bottom" delay={0.65}>
    <div className="panel-heading"><div><div className="section-kicker">PACKAGE ACTIVITY</div><h2>Latest updates</h2></div><button className="more-button" aria-label="More updates"><Icon name="more"/></button></div>
    {shipment ? <><div className="timeline">
      {events.map((event, index) => <div className={`timeline-row ${index === 0 ? 'current' : ''} ${index === events.length - 1 ? 'last' : ''}`} key={`${event.type}-${event.time}`}><span className="timeline-dot"><i/></span><div><strong>{event.title}</strong><p>{event.description}</p><small>{event.time ? new Date(event.time).toLocaleString() : 'Checkpoint recorded'}</small></div></div>)}
    </div>
    <button className="activity-link" onClick={onDetailsClick}>View shipment details <Icon name="arrow" size={15}/></button></> : <div className="activity-empty"><Icon name="bell" size={22}/><strong>No activity yet</strong><p>Package updates will show here when you have a shipment.</p></div>}
  </Reveal>
}
