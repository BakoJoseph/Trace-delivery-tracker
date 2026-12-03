import { motion, useReducedMotion } from 'motion/react'
import Reveal from './Reveal'
import WorldMapArtwork from './WorldMapArtwork'

export default function Welcome({ user, isDark }) {
  const reducedMotion = useReducedMotion()
  return <Reveal className="welcome" delay={0.2}>
    <div className="welcome-copy"><div className="eyebrow"><span className="live-dot"/> YOUR DELIVERY OVERVIEW</div><h1>Every delivery,<br/><span>in its own time.</span></h1><p>{user?.displayName ? `Welcome, ${user.displayName}.` : 'Welcome to Trace.'} Your shipment updates will appear here.</p></div>
    <div className="welcome-decoration map-decoration"><motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 0.9, delay: reducedMotion ? 0 : 0.25, ease: 'easeOut' }}><WorldMapArtwork isDark={isDark}/></motion.div></div>
  </Reveal>
}
