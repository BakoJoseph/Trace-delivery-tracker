import { auth } from '../firebase'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'

async function authorizedRequest(path, options = {}) {
  const user = auth?.currentUser
  if (!user) throw new Error('Please sign in before requesting shipment data.')
  const idToken = await user.getIdToken()
  const isMultipart = options.body instanceof FormData
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      ...(!isMultipart ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${idToken}`,
      ...options.headers,
    },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body.error || `Trace API request failed (${response.status}).`)
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

export function fetchDelivery(trackingId) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}`)
}

export function fetchDeliveries() {
  return authorizedRequest('/api/deliveries')
}

export function markDeliveryDelivered(trackingId) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}/delivered`, { method: 'PATCH' })
}

export function updateDemoDeliveryProgress(trackingId, progress) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}/progress`, {
    method: 'PATCH',
    body: JSON.stringify({ progress }),
  })
}

export function createTrackingShare(trackingId) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}/share`, { method: 'POST' })
}

export function revokeTrackingShare(trackingId) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}/share`, { method: 'DELETE' })
}

export function respondToReschedule(trackingId, approve) {
  return authorizedRequest(`/api/deliveries/${encodeURIComponent(trackingId)}/reschedule`, {
    method: 'PATCH', body: JSON.stringify({ approve }),
  })
}

export function fetchPublicTracking(token) {
  return fetch(`${apiBaseUrl}/api/public/tracking/${encodeURIComponent(token)}`).then(async (response) => {
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      throw new Error(body.error || `Tracking link could not be loaded (${response.status}).`)
    }
    return response.json()
  })
}

export function confirmPublicReceipt(token, code) {
  return fetch(`${apiBaseUrl}/api/public/tracking/${encodeURIComponent(token)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  }).then(async (response) => {
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      throw new Error(body.error || `Confirmation failed (${response.status}).`)
    }
    return response.json()
  })
}

export function requestPublicReschedule(token, requestedDate, note) {
  return fetch(`${apiBaseUrl}/api/public/tracking/${encodeURIComponent(token)}/reschedule`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestedDate, note }),
  }).then(async (response) => {
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      throw new Error(body.error || `Date request failed (${response.status}).`)
    }
    return response.json()
  })
}

export function fetchNotifications() {
  return authorizedRequest('/api/notifications')
}

export function markNotificationRead(id) {
  return authorizedRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })
}

export function markAllNotificationsRead() {
  return authorizedRequest('/api/notifications/read-all', { method: 'PATCH' })
}

export function createDelivery(delivery) {
  return authorizedRequest('/api/deliveries', {
    method: 'POST',
    body: JSON.stringify(delivery),
  })
}

export function requestEmailCode() {
  return authorizedRequest('/api/auth/email-otp/send', { method: 'POST' })
}

export function verifyEmailCode(code) {
  return authorizedRequest('/api/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ code }) })
}

export function fetchProfile() {
  return authorizedRequest('/api/profile')
}

export function saveProfile(profile) {
  return authorizedRequest('/api/profile', { method: 'PUT', body: JSON.stringify(profile) })
}

export function uploadProfilePhoto(file) {
  const form = new FormData()
  form.append('file', file)
  return authorizedRequest('/api/profile/photo', { method: 'POST', body: form })
}

