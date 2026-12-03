import lightMap from '../assets/trace-map-light.png'
import darkMap from '../assets/trace-map-dark.png'

export default function WorldMapArtwork({ className = '', isDark = false }) {
  return <img className={`world-map-art ${className}`} src={isDark ? darkMap : lightMap} alt="Stylized world map"/>
}
