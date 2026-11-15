import { motion, useReducedMotion } from 'motion/react'
import traceTruck from '../assets/trace-truck-cutout.png'
import Reveal from './Reveal'

export default function Welcome({ user }) {
  const reducedMotion = useReducedMotion()
  return <Reveal className="welcome" delay={0.2}>
    <div className="welcome-copy"><div className="eyebrow"><span className="live-dot"/> YOUR DELIVERY OVERVIEW</div><h1>Every delivery,<br/><span>in its own time.</span></h1><p>{user?.displayName ? `Welcome, ${user.displayName}.` : 'Welcome to Trace.'} Your shipment updates will appear here.</p></div>
    <div className="welcome-decoration truck-decoration"><motion.img src={traceTruck} alt="Trace delivery truck" initial={{ opacity: 0, x: reducedMotion ? 0 : 74 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 1.35, delay: reducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}/></div>
  </Reveal>
}
