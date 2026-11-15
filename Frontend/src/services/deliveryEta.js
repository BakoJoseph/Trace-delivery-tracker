const statusAliases = {
  CREATED: 'CREATED',
  Created: 'CREATED',
  PICKED_UP: 'PICKED_UP',
  'Picked up': 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  'In transit': 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  'Out for delivery': 'OUT_FOR_DELIVERY',
}

export function formatDeliveryEstimate(shipment) {
  if (shipment.status === 'DELIVERED' || shipment.status === 'Delivered') {
    const deliveredAt = shipment.deliveredAt || shipment.date
    return deliveredAt ? `Delivered ${new Date(deliveredAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : 'Delivered'
  }
  if (shipment.status === 'CANCELLED' || shipment.status === 'Cancelled') return 'Delivery cancelled'
  if (shipment.scheduledDeliveryDate) {
    const scheduled = new Date(`${shipment.scheduledDeliveryDate}T12:00:00`)
    if (!Number.isNaN(scheduled.getTime())) {
      return `Scheduled for ${scheduled.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`
    }
  }

  const stageType = statusAliases[shipment.status] || 'CREATED'
  const stageEvent = (shipment.events || []).find((event) => event.type === stageType)
  const anchor = new Date(stageEvent?.time || shipment.createdAt || Date.now())
  if (Number.isNaN(anchor.getTime())) return 'Estimate updating'
  const hoursToAdd = stageType === 'OUT_FOR_DELIVERY' ? 4 : stageType === 'IN_TRANSIT' ? 24 : stageType === 'PICKED_UP' ? 48 : 72
  const eta = new Date(anchor.getTime() + hoursToAdd * 60 * 60 * 1000)
  eta.setMinutes(Math.ceil(eta.getMinutes() / 30) * 30, 0, 0)
  const now = new Date()
  if (eta < now) return 'Estimate overdue · status update needed'
  const sameDay = eta.toDateString() === now.toDateString()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const isTomorrow = eta.toDateString() === tomorrow.toDateString()
  const time = eta.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day = sameDay ? 'Today' : isTomorrow ? 'Tomorrow' : eta.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${day}, by ${time}`
}
