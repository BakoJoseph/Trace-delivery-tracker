const technicalMessage = /(failed to fetch|networkerror|typeerror|referenceerror|exception|stack trace|\bat\s+[\w.$]+\s*\(|firebase|firestore|cloudinary|brevo|http\s+[45]\d\d|request failed\s*\(|internal server error)/i

export function getUserMessage(error, fallback = 'Something went wrong. Please try again.') {
  const message = typeof error === 'string' ? error : error?.message
  const status = error?.status

  if (status === 401) {
    if (message?.toLowerCase().includes('otp session')) return 'Your sign-in verification expired. Please request a new email code.'
    return 'Your session has expired. Please sign in again.'
  }
  if (status === 403) return 'You don’t have permission to do that.'
  if (status === 404) return message && !technicalMessage.test(message) ? message : 'We couldn’t find that item. Refresh the page and try again.'
  if (status === 429) return 'Too many attempts. Please wait a moment, then try again.'
  if (status >= 500) return 'Trace ran into a problem. Please try again in a little while.'

  const lowerMessage = message?.toLowerCase() || ''
  if (lowerMessage.includes('brevo is not configured')) return 'Email verification is temporarily unavailable. Please try again later.'
  if (lowerMessage.includes('brevo could not send')) return 'We couldn’t send your email code. Please try again shortly.'
  if (lowerMessage.includes('cloudinary is not configured')) return 'Profile photo uploads are temporarily unavailable. Please try again later.'
  if (lowerMessage.includes('wait a minute')) return 'A code was sent recently. Please wait a minute before requesting another.'
  if (lowerMessage.includes('location lookup failed')) return 'Location suggestions are unavailable right now. You can still enter the address.'
  if (lowerMessage.includes('could not locate this address')) return 'We couldn’t find that address. Check it or enter the location manually.'
  if (/failed to fetch|networkerror/i.test(message || '')) return 'We couldn’t connect to Trace. Check your internet connection and try again.'
  if (message && message.length <= 220 && !technicalMessage.test(message)) return message
  return fallback
}
