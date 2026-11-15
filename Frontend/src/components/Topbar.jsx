import { motion, useReducedMotion } from 'motion/react'
import Icon from './Icon'

export default function Topbar({ activeNav, onNotificationsClick, onProfileClick, unreadCount, isDark, onThemeToggle, onSignOut, user }) {
  const reducedMotion = useReducedMotion()
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  return <motion.header className="topbar" initial={{ opacity: 0, y: reducedMotion ? 0 : -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.7, delay: reducedMotion ? 0 : 0.15 }}>
    <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
    <div className="top-actions"><span className="today">{today}</span><button className="theme-toggle" type="button" aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} title={isDark ? 'Light mode' : 'Dark mode'} onClick={onThemeToggle}><Icon name={isDark ? 'light' : 'dark'} size={21}/></button><button className="icon-button notification" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={onNotificationsClick}><Icon name="bell"/>{unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}</button><button className="avatar top-avatar profile-avatar-button" type="button" aria-label="Open profile settings" title={`${user?.displayName || user?.email || 'Profile'} · Open profile settings`} onClick={onProfileClick}>{user?.photoURL ? <img src={user.photoURL} alt=""/> : (user?.displayName || user?.email || 'T').slice(0, 1).toUpperCase()}</button><button className="auth-access-button" type="button" aria-label="Sign out" onClick={onSignOut}><Icon name="logout" size={17}/><span>Sign out</span></button></div>
  </motion.header>
}
