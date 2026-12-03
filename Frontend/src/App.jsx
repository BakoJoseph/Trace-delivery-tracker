import { useCallback, useEffect, useRef, useState } from 'react'
import traceWordmarkLight from './assets/trace-wordmark-light.png'
import traceWordmarkDark from './assets/trace-wordmark-dark.png'
import traceMarkLight from './assets/trace-mark-light.png'
import traceMarkDark from './assets/trace-mark-dark.png'
import { initialNotifications } from './data/notifications'
import ActivityTimeline from './components/ActivityTimeline'
import AuthPage from './components/AuthPage'
import SiteIntro from './components/SiteIntro'
import EmailOtpPage from './components/EmailOtpPage'
import AppFooter from './components/AppFooter'
import NotificationsPage from './components/NotificationsPage'
import ShipmentStats from './components/ShipmentStats'
import ShipmentsTable from './components/ShipmentsTable'
import ShipmentsPage from './components/ShipmentsPage'
import SettingsPage from './components/SettingsPage'
import TrackingPage from './components/TrackingPage'
import PublicTrackingPage from './components/PublicTrackingPage'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import TrackPackageForm from './components/TrackPackageForm'
import TrackingOverview from './components/TrackingOverview'
import Welcome from './components/Welcome'
import { auth, firebaseConfigured } from './firebase'
import { createAccountWithEmail, signInWithEmail, signInWithGoogle } from './services/firebaseAuth'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { clearEmailOtpSession, createTrackingShare, fetchDelivery, fetchDeliveries, fetchNotifications, hasEmailOtpSession, markAllNotificationsRead, markDeliveryDelivered, markNotificationRead, respondToReschedule, revokeTrackingShare, updateDemoDeliveryProgress } from './services/deliveryApi'
import { getUserMessage } from './services/userMessages'
import './App.css'

const DELIVERY_PROGRESS = { CREATED: 8, PICKED_UP: 25, IN_TRANSIT: 58, OUT_FOR_DELIVERY: 85, DELIVERED: 100, CANCELLED: 0 }
const DELIVERY_LABELS = { CREATED: 'Created', PICKED_UP: 'Picked up', IN_TRANSIT: 'In transit', OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' }
const DELIVERY_CHECKPOINTS = [
  { progress: 0, type: 'CREATED', title: 'Shipment created', description: 'Sender prepared the package.' },
  { progress: 25, type: 'PICKED_UP', title: 'Picked up by courier', description: 'Courier collected the package from the sender.' },
  { progress: 58, type: 'IN_TRANSIT', title: 'Package in transit', description: 'Package is moving between delivery hubs.' },
  { progress: 85, type: 'OUT_FOR_DELIVERY', title: 'Out for delivery', description: 'Courier is completing the final delivery.' },
  { progress: 100, type: 'DELIVERED', title: 'Package delivered', description: 'Package reached its destination.' },
]
const APP_ROUTES = {
  Overview: '/overview',
  'My Shipments': '/shipments',
  'Track Package': '/track',
  Notifications: '/notifications',
  Settings: '/settings',
  'Sign in': '/login',
  'Create account': '/signup',
}

function readRoute() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const shareMatch = pathname.match(/^\/share\/([^/]+)$/)
  if (shareMatch) return { nav: 'Public Tracking', publicToken: decodeURIComponent(shareMatch[1]) }
  if (pathname === '/signup' || pathname === '/create-account') return { nav: 'Create account' }
  if (pathname === '/verify-email') return { nav: 'Sign in', verification: true }
  const trackingMatch = pathname.match(/^\/track(?:\/([^/]+))?$/)
  if (trackingMatch) return { nav: 'Track Package', trackingId: trackingMatch[1] ? decodeURIComponent(trackingMatch[1]) : null }
  const routes = Object.entries(APP_ROUTES).find(([, route]) => route === pathname)
  return { nav: routes?.[0] || 'Overview' }
}

function routePath(nav, trackingId) {
  if (nav === 'Track Package' && trackingId) return `/track/${encodeURIComponent(trackingId)}`
  return APP_ROUTES[nav] || APP_ROUTES.Overview
}

function toShipmentView(delivery) {
  const status = DELIVERY_LABELS[delivery.status] || delivery.status
  const progress = delivery.progress ?? DELIVERY_PROGRESS[delivery.status] ?? 0
  return {
    ...delivery,
    id: delivery.trackingId || delivery.id,
    name: delivery.recipientName ? `Delivery for ${delivery.recipientName}` : 'Tracked delivery',
    status,
    color: status === 'Delivered' ? 'green' : status === 'Out for delivery' ? 'orange' : status === 'Cancelled' ? 'muted' : 'blue',
    icon: 'package',
    from: delivery.pickupAddress || 'Pickup location',
    to: delivery.dropoffAddress || 'Delivery location',
    fromPosition: delivery.pickupLatitude != null && delivery.pickupLongitude != null ? [delivery.pickupLatitude, delivery.pickupLongitude] : null,
    toPosition: delivery.dropoffLatitude != null && delivery.dropoffLongitude != null ? [delivery.dropoffLatitude, delivery.dropoffLongitude] : null,
    progress,
    events: delivery.events || [],
    shareToken: delivery.shareToken || null,
    rescheduleRequest: delivery.rescheduleRequest || null,
    scheduledDeliveryDate: delivery.scheduledDeliveryDate || null,
    recipientConfirmed: delivery.recipientConfirmed || false,
    date: delivery.deliveredAt ? new Date(delivery.deliveredAt).toLocaleString() : delivery.updatedAt ? new Date(delivery.updatedAt).toLocaleString() : delivery.createdAt ? new Date(delivery.createdAt).toLocaleString() : 'Recently created',
  }
}

function App() {
  const [query, setQuery] = useState('')
  const [activeShipment, setActiveShipment] = useState(null)
  const [shipments, setShipments] = useState([])
  const [shipmentsLoading, setShipmentsLoading] = useState(false)
  const [shipmentsError, setShipmentsError] = useState('')
  const [searched, setSearched] = useState(false)
  const [activeNav, setActiveNav] = useState(() => readRoute().nav)
  const [publicToken, setPublicToken] = useState(() => readRoute().publicToken || null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const deliveredDemoIds = useRef(new Set())
  const persistedProgressRef = useRef(new Map())
  const shipmentProgressContextRef = useRef(null)
  shipmentProgressContextRef.current = { activeShipment, shipments }
  const [currentUser, setCurrentUser] = useState(null)
  const [otpVerified, setOtpVerified] = useState(false)
  const [authReady, setAuthReady] = useState(!firebaseConfigured)
  const [showSiteIntro, setShowSiteIntro] = useState(true)
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('trace-theme') === 'dark'
    } catch {
      return false
    }
  })

  const completeSiteIntro = useCallback(() => setShowSiteIntro(false), [])

  const reloadNotifications = useCallback(async () => {
    if (!currentUser?.uid || !otpVerified) return
    setNotificationsLoading(true)
    setNotificationsError('')
    try {
      setNotifications(await fetchNotifications())
    } catch (error) {
      setNotificationsError(getUserMessage(error, 'We couldn’t load your notifications. Please try again.'))
    } finally {
      setNotificationsLoading(false)
    }
  }, [currentUser?.uid, otpVerified])

  const handleMarkNotificationRead = useCallback(async (id) => {
    try {
      await markNotificationRead(id)
      setNotifications((current) => current.map((notification) => notification.id === id ? { ...notification, unread: false } : notification))
      setNotificationsError('')
    } catch (error) {
      setNotificationsError(getUserMessage(error, 'We couldn’t update this notification. Please try again.'))
    }
  }, [])

  const handleMarkAllNotificationsRead = useCallback(async () => {
    try {
      await markAllNotificationsRead()
      setNotifications((current) => current.map((notification) => ({ ...notification, unread: false })))
      setNotificationsError('')
    } catch (error) {
      setNotificationsError(getUserMessage(error, 'We couldn’t update your notifications. Please try again.'))
    }
  }, [])

  useEffect(() => {
    if (!auth) return undefined
    return onAuthStateChanged(auth, async (user) => {
      const route = readRoute()
      setAuthReady(false)
      setCurrentUser(user)
      setOtpVerified(false)
      if (route.publicToken) {
        setPublicToken(route.publicToken)
        setActiveNav('Public Tracking')
        setAuthReady(true)
        return
      }
      setPublicToken(null)
      if (user) {
        // Reuse the saved OTP token on reload. Protected API requests validate
        // it server-side and dispatch an OTP challenge only when it is rejected.
        const validSession = hasEmailOtpSession()
        if (auth.currentUser?.uid !== user.uid) return
        if (!validSession) {
          setActiveNav('Sign in')
          window.history.replaceState({}, '', '/verify-email')
        } else {
          setOtpVerified(true)
          const targetNav = route.nav === 'Create account' || route.nav === 'Sign in' ? 'Overview' : route.nav
          setActiveNav(targetNav)
          window.history.replaceState({}, '', routePath(targetNav, route.trackingId))
          if (targetNav === 'Track Package' && route.trackingId) {
            setQuery(route.trackingId)
            fetchDelivery(route.trackingId).then((delivery) => {
              const view = toShipmentView(delivery)
              setActiveShipment(view)
              setShipments((current) => current.some((shipment) => shipment.id === view.id) ? current : [view, ...current])
            }).catch(() => setActiveShipment(null))
          }
        }
      } else if (route.nav === 'Create account') {
        clearEmailOtpSession()
        setActiveNav('Create account')
        window.history.replaceState({}, '', APP_ROUTES['Create account'])
      } else {
        clearEmailOtpSession()
        setActiveNav('Sign in')
        window.history.replaceState({}, '', APP_ROUTES['Sign in'])
      }
      setAuthReady(true)
    })
  }, [])

  useEffect(() => {
    function handlePopState() {
      const route = readRoute()
      if (route.publicToken) {
        setPublicToken(route.publicToken)
        setActiveNav('Public Tracking')
        return
      }
      setPublicToken(null)
      if (!currentUser) {
        if (route.nav === 'Create account') {
          setActiveNav('Create account')
        } else {
          setActiveNav('Sign in')
          window.history.replaceState({}, '', APP_ROUTES['Sign in'])
        }
        return
      }
      if (!otpVerified) {
        setActiveNav('Sign in')
        window.history.replaceState({}, '', '/verify-email')
        return
      }
      const targetNav = route.nav === 'Create account' || route.nav === 'Sign in' ? 'Overview' : route.nav
      setActiveNav(targetNav)
      if (targetNav === 'Track Package' && route.trackingId) {
        setQuery(route.trackingId)
        fetchDelivery(route.trackingId).then((delivery) => setActiveShipment(toShipmentView(delivery))).catch(() => setActiveShipment(null))
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [currentUser, otpVerified])

  useEffect(() => {
    function handleOtpRequired() {
      if (!auth.currentUser) return
      setOtpVerified(false)
      setActiveNav('Sign in')
      window.history.replaceState({}, '', '/verify-email')
    }
    window.addEventListener('trace:email-otp-required', handleOtpRequired)
    return () => window.removeEventListener('trace:email-otp-required', handleOtpRequired)
  }, [])

  useEffect(() => {
    if (!currentUser?.uid || !otpVerified) {
      setShipments([])
      setShipmentsLoading(false)
      setShipmentsError('')
      setNotifications([])
      setNotificationsLoading(false)
      setNotificationsError('')
      return
    }
    let active = true
    setShipmentsLoading(true)
    setShipmentsError('')
    setNotificationsLoading(true)
    setNotificationsError('')
    fetchDeliveries()
      .then((deliveryList) => { if (active) { setShipments(deliveryList.map(toShipmentView)); setShipmentsError('') } })
      .catch((error) => { if (active) { setShipments([]); setShipmentsError(getUserMessage(error, 'We couldn’t load your shipments. Please try again.')) } })
      .finally(() => { if (active) setShipmentsLoading(false) })
    fetchNotifications()
      .then((notificationList) => { if (active) { setNotifications(notificationList); setNotificationsError('') } })
      .catch((error) => { if (active) { setNotifications([]); setNotificationsError(getUserMessage(error, 'We couldn’t load your notifications. Please try again.')) } })
      .finally(() => { if (active) setNotificationsLoading(false) })
    return () => { active = false }
  }, [currentUser?.uid, otpVerified])

  useEffect(() => {
    if (activeNav === 'Notifications') reloadNotifications()
  }, [activeNav, reloadNotifications])

  const handleDemoProgress = useCallback((trackingId, progress) => {
    const { activeShipment: currentActiveShipment, shipments: currentShipments } = shipmentProgressContextRef.current || {}
    const knownShipment = currentActiveShipment?.id === trackingId ? currentActiveShipment : currentShipments?.find((item) => item.id === trackingId)
    const scheduledDate = knownShipment?.scheduledDeliveryDate
    const isBeforeScheduledDate = scheduledDate && scheduledDate > new Date().toISOString().slice(0, 10)
    const effectiveProgress = isBeforeScheduledDate ? Math.min(progress, 85) : progress
    const status = effectiveProgress >= 100 ? 'Delivered' : effectiveProgress >= 85 ? 'Out for delivery' : effectiveProgress >= 58 ? 'In transit' : effectiveProgress >= 25 ? 'Picked up' : 'Created'
    const color = status === 'Delivered' ? 'green' : status === 'Out for delivery' ? 'orange' : 'blue'
    const update = (shipment) => {
      if (shipment.id !== trackingId) return shipment
      const events = [...(shipment.events || [])]
      for (const checkpoint of DELIVERY_CHECKPOINTS) {
        if (effectiveProgress >= checkpoint.progress && !events.some((event) => event.type === checkpoint.type)) {
          events.push({ ...checkpoint, time: new Date().toISOString() })
        }
      }
      return { ...shipment, progress: Math.floor(effectiveProgress), status, color, events }
    }
    setActiveShipment((shipment) => shipment?.id === trackingId ? update(shipment) : shipment)
    setShipments((current) => current.map(update))
    const persistedStep = Math.floor(effectiveProgress / 5) * 5
    const previousStep = persistedProgressRef.current.get(trackingId) || 0
    if (persistedStep > previousStep) {
      persistedProgressRef.current.set(trackingId, persistedStep)
      updateDemoDeliveryProgress(trackingId, effectiveProgress).catch(() => {
        if (persistedProgressRef.current.get(trackingId) === persistedStep) persistedProgressRef.current.set(trackingId, previousStep)
      })
    }
  }, [])

  const refreshShipments = useCallback(async () => {
    setShipmentsLoading(true)
    setShipmentsError('')
    try {
      setShipments((await fetchDeliveries()).map(toShipmentView))
    } catch (error) {
      const message = getUserMessage(error, 'We couldn’t load your shipments. Please try again.')
      setShipmentsError(message)
      throw new Error(message)
    } finally {
      setShipmentsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!currentUser || !otpVerified || activeNav !== 'My Shipments') return undefined
    const interval = window.setInterval(() => {
      fetchDeliveries().then((deliveryList) => setShipments(deliveryList.map(toShipmentView))).catch(() => {})
      fetchNotifications().then(setNotifications).catch(() => {})
    }, 15000)
    return () => window.clearInterval(interval)
  }, [activeNav, currentUser?.uid, otpVerified])

  const handleCreateTrackingShare = useCallback(async (trackingId) => {
    const result = await createTrackingShare(trackingId)
    await refreshShipments()
    return result
  }, [refreshShipments])

  const handleRevokeTrackingShare = useCallback(async (trackingId) => {
    await revokeTrackingShare(trackingId)
    await refreshShipments()
  }, [refreshShipments])

  const handleRespondToReschedule = useCallback(async (trackingId, approve) => {
    await respondToReschedule(trackingId, approve)
    const [deliveryList, notificationList] = await Promise.all([fetchDeliveries(), fetchNotifications()])
    setShipments(deliveryList.map(toShipmentView))
    setNotifications(notificationList)
  }, [])

  const handleDemoDelivered = useCallback(async (trackingId) => {
    if (deliveredDemoIds.current.has(trackingId)) return
    deliveredDemoIds.current.add(trackingId)
    try {
      await markDeliveryDelivered(trackingId)
      const [deliveryList, notificationList] = await Promise.all([fetchDeliveries(), fetchNotifications()])
      setShipments(deliveryList.map(toShipmentView))
      setShipmentsError('')
      setNotifications(notificationList)
      setNotificationsError('')
      setActiveShipment((current) => current?.id === trackingId
        ? { ...current, status: 'Delivered', progress: 100, color: 'green' }
        : current)
    } catch (error) {
      deliveredDemoIds.current.delete(trackingId)
      throw error
    }
  }, [])

  async function submitAuth({ mode, name, email, password }) {
    if (mode === 'Create account') await createAccountWithEmail(name, email, password)
    else await signInWithEmail(email, password)
  }

  async function submitGoogleAuth() {
    await signInWithGoogle()
  }

  function signOutFromApp() {
    clearEmailOtpSession()
    return signOut(auth)
  }

  function toggleTheme() {
    setIsDark((current) => {
      const next = !current
      try {
        localStorage.setItem('trace-theme', next ? 'dark' : 'light')
      } catch {
        // Theme still changes for this session if storage is unavailable.
      }
      return next
    })
  }

  async function trackPackage(event) {
    event.preventDefault()
    const trackingId = query.trim()
    if (!trackingId) return
    const existingShipment = shipments.find((shipment) => shipment.id?.toLowerCase() === trackingId.toLowerCase())
    if (existingShipment) {
      setActiveShipment(existingShipment)
      setSearched(true)
      navigate('Track Package', trackingId)
      return
    }
    try {
      const delivery = await fetchDelivery(trackingId)
      const view = toShipmentView(delivery)
      setActiveShipment(view)
      setShipments((current) => current.some((shipment) => shipment.id === view.id) ? current : [view, ...current])
      setSearched(true)
      navigate('Track Package', trackingId)
    } catch (error) {
      setActiveShipment(null)
      setSearched(true)
    }
  }

  function navigate(label, trackingId = null) {
    if (!currentUser) {
      const authRoute = label === 'Create account' ? 'Create account' : 'Sign in'
      setActiveNav(authRoute)
      window.history.pushState({}, '', APP_ROUTES[authRoute])
      return
    }
    if (label === 'Create account' || label === 'Sign in') label = 'Overview'
    if (label === 'Track Package') trackingId = trackingId || activeShipment?.id || null
    setActiveNav(label)
    const nextPath = routePath(label, trackingId)
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath)
    if (label === 'Track Package') requestAnimationFrame(() => document.getElementById('track-input')?.focus())
    if (label === 'My Shipments') requestAnimationFrame(() => document.getElementById('shipments')?.scrollIntoView({ behavior: 'smooth' }))
    if (label === 'Overview' || label === 'Notifications' || label === 'Settings' || label === 'Sign in') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openTracking(trackingId) {
    setQuery(trackingId)
    const existingShipment = shipments.find((shipment) => shipment.id?.toLowerCase() === trackingId.toLowerCase())
    if (existingShipment) {
      setActiveShipment(existingShipment)
      setSearched(true)
      navigate('Track Package', trackingId)
      return
    }
    navigate('Track Package', trackingId)
    fetchDelivery(trackingId).then((delivery) => {
      const view = toShipmentView(delivery)
      setActiveShipment(view)
      setShipments((current) => current.some((shipment) => shipment.id === view.id) ? current : [view, ...current])
      setSearched(true)
    }).catch(() => { setActiveShipment(null); setSearched(true) })
  }

  if (publicToken) return <><PublicTrackingPage key={publicToken} token={publicToken} isDark={isDark} onThemeToggle={toggleTheme}/>{showSiteIntro && <SiteIntro isDark={isDark} onComplete={completeSiteIntro}/>}</>
  if (!authReady) return <><div className={`auth-loading ${isDark ? 'theme-dark' : 'theme-light'}`} role="status">Checking your Trace session…</div>{showSiteIntro && <SiteIntro isDark={isDark} onComplete={completeSiteIntro}/>}</>

  return <><div className={`app-shell ${sidebarCollapsed ? 'is-collapsed' : ''} ${mobileSidebarOpen ? 'mobile-drawer-open' : ''} ${isDark ? 'theme-dark' : 'theme-light'}`}>
    {!currentUser ? <AuthPage mode={activeNav === 'Create account' ? 'Create account' : 'Sign in'} onModeChange={navigate} onBack={() => navigate('Sign in')} onEmailSubmit={submitAuth} onGoogleSubmit={submitGoogleAuth} authConfigured={firebaseConfigured}/> : !otpVerified ? <EmailOtpPage user={currentUser} onVerified={() => { setOtpVerified(true); navigate('Overview') }} onSignOut={signOutFromApp}/> : <>
      <Sidebar logo={isDark ? traceWordmarkDark : traceWordmarkLight} mark={isDark ? traceMarkDark : traceMarkLight} activeNav={activeNav} onNavigate={navigate} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((current) => !current)} mobileOpen={mobileSidebarOpen} onMobileOpen={() => setMobileSidebarOpen(true)} onMobileClose={() => setMobileSidebarOpen(false)} user={currentUser}/>
      {mobileSidebarOpen && <button className="mobile-sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileSidebarOpen(false)}/>}
      <main className="main-content" id="overview">
        <Topbar activeNav={activeNav} onNotificationsClick={() => navigate('Notifications')} onProfileClick={() => navigate('Settings')} unreadCount={notifications.filter((notification) => notification.unread).length} isDark={isDark} onThemeToggle={toggleTheme} onSignOut={signOutFromApp} user={currentUser}/>
        {activeNav === 'My Shipments' ? <ShipmentsPage shipments={shipments} loading={shipmentsLoading} loadError={shipmentsError} onCreated={refreshShipments} onTrack={openTracking} onShare={handleCreateTrackingShare} onRevokeShare={handleRevokeTrackingShare} onRespondToReschedule={handleRespondToReschedule}/> : activeNav === 'Notifications' ? <NotificationsPage notifications={notifications} loading={notificationsLoading} loadError={notificationsError} onRetry={reloadNotifications} onMarkRead={handleMarkNotificationRead} onMarkAllRead={handleMarkAllNotificationsRead} onTrack={openTracking}/> : activeNav === 'Settings' ? <SettingsPage user={currentUser} onProfileUpdated={setCurrentUser}/> : activeNav === 'Track Package' ? <TrackingPage shipment={activeShipment} onProgressChange={handleDemoProgress} onDemoDelivered={handleDemoDelivered} onBack={() => navigate('Overview')} onDetailsClick={() => navigate('My Shipments')}/> : <>
          <Welcome user={currentUser} isDark={isDark}/>
          <TrackPackageForm query={query} onQueryChange={setQuery} onSubmit={trackPackage} searched={searched} activeShipment={activeShipment}/>
          <ShipmentStats shipments={shipments}/>
          <section className="content-grid"><TrackingOverview shipment={activeShipment}/><ActivityTimeline shipment={activeShipment} onDetailsClick={() => document.getElementById('shipments')?.scrollIntoView({ behavior: 'smooth' })}/></section>
          <ShipmentsTable shipments={shipments} loading={shipmentsLoading} loadError={shipmentsError} activeShipment={activeShipment} onSelect={(shipment) => { setActiveShipment(shipment); setSearched(false) }} onAllShipments={() => navigate('My Shipments')}/>
          <AppFooter/>
        </>}
      </main>
    </>}
  </div>{showSiteIntro && <SiteIntro isDark={isDark} onComplete={completeSiteIntro}/>}</>
}

export default App
