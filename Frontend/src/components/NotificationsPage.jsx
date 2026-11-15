import { useState } from 'react'
import { motion } from 'motion/react'
import Reveal from './Reveal'
import Icon from './Icon'

function formatNotificationTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const ageMs = Date.now() - date.getTime()
  if (ageMs < 60_000) return 'Just now'
  if (ageMs < 3_600_000) return `${Math.floor(ageMs / 60_000)} min ago`
  if (date.toDateString() === new Date().toDateString()) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function NotificationsPage({ notifications, loading = false, loadError = '', onRetry, onMarkRead, onMarkAllRead, onTrack }) {
  const [filter, setFilter] = useState('all')
  const unreadCount = notifications.filter((notification) => notification.unread).length
  const visibleNotifications = filter === 'unread' ? notifications.filter((notification) => notification.unread) : notifications

  return <div className="page-content notifications-page">
    <Reveal className="page-intro"><div><div className="section-kicker">STAY IN THE LOOP</div><h1>Notifications</h1><p>Delivery updates and account activity, all in one place.</p></div><button className="secondary-button" type="button" onClick={onMarkAllRead} disabled={!unreadCount}><Icon name="check" size={15}/>Mark all as read</button></Reveal>
    <Reveal className="panel notification-panel" delay={0.15}>
      <div className="notification-toolbar"><div className="filter-tabs" role="group" aria-label="Filter notifications"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All <span>{notifications.length}</span></button><button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>Unread <span>{unreadCount}</span></button></div><span className="notification-count">{unreadCount ? `${unreadCount} unread` : 'All caught up'}</span></div>
      {loadError && <p className="auth-notice" role="alert">{loadError} <button className="text-button" type="button" onClick={onRetry}>Try again</button></p>}
      {loading ? <div className="notifications-empty"><strong>Loading notifications…</strong></div> : visibleNotifications.length ? <div className="notification-list">{visibleNotifications.map((notification, index) => <motion.article key={notification.id} className={`notification-item ${notification.unread ? 'is-unread' : ''}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: index * 0.12 }}>
        <div className={`notification-icon ${notification.icon}`}><Icon name={notification.icon} size={18}/></div><div className="notification-copy"><div className="notification-title-row"><h2>{notification.title}</h2>{notification.unread && <span className="unread-dot" aria-label="Unread"/>}</div><p>{notification.message}</p><small>{formatNotificationTime(notification.time)}</small></div><div className="notification-actions">{notification.trackingId && <button type="button" className="text-button" onClick={() => onTrack(notification.trackingId)}>Track package <Icon name="arrow" size={14}/></button>}{notification.unread && <button type="button" className="read-button" onClick={() => onMarkRead(notification.id)}>Mark read</button>}</div>
      </motion.article>)}</div> : !loadError && <div className="notifications-empty"><div><Icon name="check" size={22}/></div><h2>You’re all caught up</h2><p>New delivery updates will appear here.</p></div>}
    </Reveal>
  </div>
}
