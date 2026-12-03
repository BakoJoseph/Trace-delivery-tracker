import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import Icon from './Icon'
import { getUserMessage } from '../services/userMessages'
import 'leaflet/dist/leaflet.css'

const packageSvg = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>'
const deliveredSvg = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
const packageMarker = L.divIcon({ className: 'trace-map-marker package-marker', html: `<span>${packageSvg}</span>`, iconSize: [44, 44], iconAnchor: [22, 22] })
const deliveredMarker = L.divIcon({ className: 'trace-map-marker delivered-marker', html: `<span>${deliveredSvg}</span>`, iconSize: [44, 44], iconAnchor: [22, 22] })

function MapViewport({ points }) {
  const map = useMap()
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      map.invalidateSize()
      if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 10 })
      else if (points.length === 1) map.setView(points[0], 10)
    })
    return () => cancelAnimationFrame(frame)
  }, [map, points])
  return null
}

export default function ShipmentMap({ shipment, progress = shipment.progress }) {
  const [resolvedRoute, setResolvedRoute] = useState([])
  const [routeShape, setRouteShape] = useState([])
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const valid = (position) => Array.isArray(position) && position.length === 2 && position.every(Number.isFinite)
    const resolveAddress = async (address) => {
      const params = new URLSearchParams({ q: address, limit: '1', lang: 'en' })
      const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal: controller.signal })
      if (!response.ok) throw new Error('Could not locate this address.')
      const feature = (await response.json()).features?.[0]
      if (!feature?.geometry?.coordinates) throw new Error('Could not locate this address.')
      const [longitude, latitude] = feature.geometry.coordinates
      return [latitude, longitude]
    }
    setRouteError('')
    setRouteLoading(true)
    Promise.all([
      valid(shipment.fromPosition) ? shipment.fromPosition : resolveAddress(shipment.from),
      valid(shipment.toPosition) ? shipment.toPosition : resolveAddress(shipment.to),
    ]).then(setResolvedRoute).catch((error) => {
      if (error.name !== 'AbortError') { setResolvedRoute([]); setRouteError(getUserMessage(error, 'We couldn’t place these locations on the map. Check the addresses and try again.')) }
    }).finally(() => { if (!controller.signal.aborted) setRouteLoading(false) })
    return () => controller.abort()
  }, [shipment.id, shipment.from, shipment.to, shipment.fromPosition, shipment.toPosition])

  useEffect(() => {
    if (resolvedRoute.length !== 2) { setRouteShape([]); return undefined }
    const controller = new AbortController()
    const [from, to] = resolvedRoute
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`
    fetch(routeUrl, { signal: controller.signal }).then((response) => response.json()).then((data) => {
      const coordinates = data.routes?.[0]?.geometry?.coordinates
      setRouteShape(coordinates?.length ? coordinates.map(([longitude, latitude]) => [latitude, longitude]) : resolvedRoute)
    }).catch(() => setRouteShape(resolvedRoute))
    return () => controller.abort()
  }, [resolvedRoute])

  const route = resolvedRoute
  const mapPath = routeShape.length > 1 ? routeShape : route
  const pathMetrics = useMemo(() => {
    if (mapPath.length < 2) return null
    const distances = [0]
    for (let index = 1; index < mapPath.length; index += 1) {
      distances.push(distances[index - 1] + L.latLng(mapPath[index - 1]).distanceTo(L.latLng(mapPath[index])))
    }
    return { distances, total: distances[distances.length - 1] }
  }, [mapPath])
  const estimatedPosition = useMemo(() => {
    if (!pathMetrics || pathMetrics.total <= 0) return null
    const targetDistance = pathMetrics.total * (progress / 100)
    let segmentIndex = pathMetrics.distances.findIndex((distance) => distance >= targetDistance)
    if (segmentIndex < 1) segmentIndex = 1
    const previousDistance = pathMetrics.distances[segmentIndex - 1]
    const segmentDistance = pathMetrics.distances[segmentIndex] - previousDistance
    const segmentProgress = segmentDistance ? (targetDistance - previousDistance) / segmentDistance : 0
    const from = mapPath[segmentIndex - 1]
    const to = mapPath[segmentIndex]
    return [from[0] + (to[0] - from[0]) * segmentProgress, from[1] + (to[1] - from[1]) * segmentProgress]
  }, [mapPath, pathMetrics, progress])
  const routeAhead = useMemo(() => {
    if (!estimatedPosition || progress >= 100 || !pathMetrics) return []
    const targetDistance = pathMetrics.total * (progress / 100)
    let segmentIndex = pathMetrics.distances.findIndex((distance) => distance >= targetDistance)
    if (segmentIndex < 1) segmentIndex = 1
    return [estimatedPosition, ...mapPath.slice(segmentIndex + 1)]
  }, [estimatedPosition, mapPath, pathMetrics, progress])
  const points = route

  return <section className="tracking-map-shell" aria-label="Shipment map">
    <div className="map-heading"><div><span className="map-title">SHIPMENT MAP</span><span className="map-subtitle">Route preview</span></div></div>
    {routeError && <p className="location-message" role="status">{routeError}</p>}
    <div className="map-frame">
      <MapContainer center={route[0] || [9.082, 8.675]} zoom={route.length === 2 ? 7 : 5} scrollWheelZoom={false} zoomControl className="shipment-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapViewport points={points}/>
        {routeAhead.length > 1 && <Polyline positions={routeAhead} pathOptions={{ color: '#007aff', weight: 5, opacity: 0.85}}/>}
        {route.length === 2 && <><CircleMarker center={route[0]} radius={6} pathOptions={{ color: '#fff', weight: 3, fillColor: '#aaa', fillOpacity: 1 }}><Tooltip>{shipment.from} · pickup</Tooltip></CircleMarker><CircleMarker center={route[1]} radius={6} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1d1d1f', fillOpacity: 1 }}><Tooltip>{shipment.to} · delivery</Tooltip></CircleMarker>{estimatedPosition && <Marker position={estimatedPosition} icon={progress >= 100 ? deliveredMarker : packageMarker} zIndexOffset={500}><Tooltip>{progress >= 100 ? 'Package delivered' : 'Demo package position'}</Tooltip></Marker>}</>}
      </MapContainer>
      {routeLoading && <div className="map-status-overlay">Finding route…</div>}
    </div>
    <p className="map-caption">{route.length === 2 ? shipment.status === 'Delivered' || shipment.status === 'Cancelled' ? 'Driving route preview on the street map.' : 'Demo simulation: package, progress, and activity update together; this is not live driver location.' : 'Pickup and delivery locations are being resolved for the map.'}</p>
  </section>
}
