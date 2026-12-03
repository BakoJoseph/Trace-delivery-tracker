import Reveal from './Reveal'
import Icon from './Icon'

export default function TrackPackageForm({ query, onQueryChange, onSubmit, searched, activeShipment }) {
  return <div>
    <Reveal as="form" className="track-bar" onSubmit={onSubmit} direction="bottom" delay={0.95}>
      <div className="track-icon"><Icon name="search" size={19}/></div><label className="sr-only" htmlFor="track-input">Tracking number</label>
      <input id="track-input" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Enter a tracking number to follow your package"/>
      <span className="track-hint">Try TRC-2849-1037</span><button type="submit">Track package <Icon name="arrow" size={16}/></button>
    </Reveal>
    {searched && <p className={`search-result ${activeShipment ? 'found' : 'not-found'}`}>{activeShipment ? `Tracking ${activeShipment.id} — ${activeShipment.status}.` : 'No package found with that tracking number. Check it and try again.'}</p>}
  </div>
}
