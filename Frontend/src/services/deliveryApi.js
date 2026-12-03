import { auth } from '../firebase'
import { getUserMessage } from './userMessages'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
const otpSessionStorageKey = 'trace-email-otp-session'

function readEmailOtpSession() {
  try {
    const persistentToken = localStorage.getItem(otpSessionStorageKey)
    if (persistentToken) return persistentToken
  } catch { /* Fall back to the current tab when persistent browser storage is unavailable. */ }
  try {
    const tabToken = sessionStorage.getItem(otpSessionStorageKey)
    if (!tabToken) return null
    try {
      localStorage.setItem(otpSessionStorageKey, tabToken)
      sessionStorage.removeItem(otpSessionStorageKey)
    } catch { /* Keep the token in session storage if local storage is disabled. */ }
    return tabToken
  } catch { return null }
}

async function authorizedRequest(path, options = {}) {
  const user = auth?.currentUser
  if (!user) throw new Error('Please sign in before requesting shipment data.')
  let idToken
  try {
    idToken = await user.getIdToken()
  } catch (error) {
    throw new Error(getUserMessage(error, 'Your sign-in session needs refreshing. Please sign in again.'))
  }
  const isMultipart = options.body instanceof FormData
  const otpSessionToken = readEmailOtpSession()
  let response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers: {
        ...(!isMultipart ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${idToken}`,
        ...(otpSessionToken ? { 'X-Trace-OTP-Session': otpSessionToken } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    throw new Error(getUserMessage(error, 'We couldn’t reach Trace. Check your connection and try again.'))
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    if (response.status === 401 && body.error?.includes('email OTP session')) {
      clearEmailOtpSession()
      window.dispatchEvent(new Event('trace:email-otp-required'))
    }
    const error = new Error(getUserMessage({ message: body.error, status: response.status }, 'We couldn’t complete that request. Please try again.'))
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

async function publicRequest(path, options = {}, fallback = 'We couldn’t complete that request. Please try again.') {
  let response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, options)
  } catch (error) {
    throw new Error(getUserMessage(error, 'We couldn’t connect to Trace. Check your internet connection and try again.'))
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(getUserMessage({ message: body.error, status: response.status }, fallback))
  }
  return response.json()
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
  return publicRequest(`/api/public/tracking/${encodeURIComponent(token)}`, {}, 'We couldn’t load this tracking link. Check the link and try again.')
}

export function confirmPublicReceipt(token, code) {
  return publicRequest(`/api/public/tracking/${encodeURIComponent(token)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  }, 'We couldn’t confirm receipt. Check the code and try again.')
}

export function requestPublicReschedule(token, requestedDate, note) {
  return publicRequest(`/api/public/tracking/${encodeURIComponent(token)}/reschedule`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestedDate, note }),
  }, 'We couldn’t request another delivery date. Please try again.')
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
  return authorizedRequest('/api/auth/email-otp/verify', { method: 'POST', body: JSON.stringify({ code }) }).then((result) => {
    try {
      localStorage.setItem(otpSessionStorageKey, result.sessionToken)
      try { sessionStorage.removeItem(otpSessionStorageKey) } catch { /* The persistent token is already saved. */ }
    } catch {
      try {
        sessionStorage.setItem(otpSessionStorageKey, result.sessionToken)
      } catch {
        throw new Error('Your browser couldn’t save the sign-in session. Enable site storage and try again.')
      }
    }
    return result
  })
}

export function validateEmailOtpSession() {
  return authorizedRequest('/api/auth/email-otp/session')
}

export function hasEmailOtpSession() {
  return Boolean(readEmailOtpSession())
}

export function clearEmailOtpSession() {
  try { localStorage.removeItem(otpSessionStorageKey) } catch { /* Persistent browser storage can be unavailable. */ }
  try { sessionStorage.removeItem(otpSessionStorageKey) } catch { /* Tab storage can be unavailable. */ }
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

