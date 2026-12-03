import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import Icon from './Icon'

export default function Sidebar({ logo, mark, activeNav, onNavigate, collapsed, onToggle, mobileOpen, onMobileOpen, onMobileClose, user }) {
  const reducedMotion = useReducedMotion()
  const pointerStartX = useRef(null)
  const collapseStartTimer = useRef(null)
  const iconRevealTimer = useRef(null)
  const [iconsFading, setIconsFading] = useState(false)
  const navItems = [['Overview', 'grid'], ['My Shipments', 'shipments'], ['Track Package', 'pin'], ['Notifications', 'bell']]
  const isMobile = () => window.matchMedia('(max-width: 760px)').matches
  const toggleSidebar = () => {
    if (reducedMotion || isMobile()) {
      onToggle()
      return
    }

    window.clearTimeout(collapseStartTimer.current)
    window.clearTimeout(iconRevealTimer.current)
    setIconsFading(true)
    collapseStartTimer.current = window.setTimeout(onToggle, 220)
    iconRevealTimer.current = window.setTimeout(() => setIconsFading(false), 1070)
  }
  const startPointer = (event) => {
    pointerStartX.current = event.clientX
    if (isMobile() && event.pointerType === 'touch' && !mobileOpen && !event.target.closest('.brand')) onMobileOpen()
  }
  const finishSwipe = (event) => {
    if (pointerStartX.current === null) return
    const distance = event.clientX - pointerStartX.current
    pointerStartX.current = null
    if (isMobile()) {
      if (mobileOpen && distance < -72) onMobileClose()
      if (!mobileOpen && distance > 72) onMobileOpen()
      return
    }
    if (collapsed && distance > 72) toggleSidebar()
    if (!collapsed && distance < -72) toggleSidebar()
  }
  const handleBrandClick = () => {
    if (isMobile()) {
      if (mobileOpen) onMobileClose()
      else onMobileOpen()
      return
    }
    toggleSidebar()
  }
  const handleNavigate = (label) => {
    onNavigate(label)
    if (isMobile()) onMobileClose()
  }

  useEffect(() => () => {
    window.clearTimeout(collapseStartTimer.current)
    window.clearTimeout(iconRevealTimer.current)
  }, [])

  return <motion.aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${iconsFading ? 'icons-fading' : ''} ${mobileOpen ? 'mobile-open' : ''}`} onPointerDown={startPointer} onPointerUp={finishSwipe} onPointerCancel={() => { pointerStartX.current = null }} initial={{ x: reducedMotion ? 0 : -18 }} animate={{ x: 0, width: collapsed ? 76 : 252 }} transition={{ duration: reducedMotion ? 0 : 0.85, ease: [0.22, 1, 0.36, 1] }}>
    <button className="brand" type="button" aria-label={isMobile() ? (mobileOpen ? 'Close navigation' : 'Open navigation') : (collapsed ? 'Expand sidebar' : 'Collapse sidebar')} aria-expanded={isMobile() ? mobileOpen : !collapsed} title={isMobile() ? (mobileOpen ? 'Close navigation' : 'Open navigation') : (collapsed ? 'Expand sidebar' : 'Collapse sidebar')} onClick={handleBrandClick}><img className="brand-mark" src={mark} alt="" aria-hidden="true"/><img className="brand-wordmark" src={logo} alt="Trace"/></button>
    <div className="workspace-label">WORKSPACE</div>
    <nav className="side-nav" aria-label="Main navigation">
      {navItems.map(([label, icon]) => <button key={label} className={`nav-item ${activeNav === label ? 'selected' : ''}`} onClick={() => handleNavigate(label)}><Icon name={icon}/><span className="nav-label">{label}</span></button>)}
    </nav>
    <button className={`nav-item settings-nav-item ${activeNav === 'Settings' ? 'selected' : ''}`} onClick={() => handleNavigate('Settings')}><Icon name="settings"/><span className="nav-label">Settings</span></button>
    <div className="sidebar-bottom">
      <div className="help-card"><div className="help-icon"><Icon name="help" size={14}/></div><strong>Need a hand?</strong><p>Our team is always here for you.</p><a href="mailto:hello@trace.delivery">Get in touch <Icon name="arrow" size={14}/></a></div>
      <button className="profile" type="button" aria-label="Open profile settings" title="Open profile settings" onClick={() => handleNavigate('Settings')}><span className="avatar">{user?.photoURL ? <img src={user.photoURL} alt=""/> : (user?.displayName || user?.email || 'T').slice(0, 1).toUpperCase()}</span><span className="profile-copy"><strong>{user?.displayName || user?.email?.split('@')[0] || 'Trace account'}</strong><small>{user?.email || 'Signed-in account'}</small></span><span className="profile-dots"><Icon name="more"/></span></button>
    </div>
  </motion.aside>
}
