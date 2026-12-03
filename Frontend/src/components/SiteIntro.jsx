import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { MdLocationOn } from 'react-icons/md'
import traceWordmarkLight from '../assets/trace-wordmark-light.png'
import traceWordmarkDark from '../assets/trace-wordmark-dark.png'
import traceMarkLight from '../assets/trace-mark-light.png'
import traceMarkDark from '../assets/trace-mark-dark.png'
import Icon from './Icon'
import './SiteIntro.css'

const captions = [
  { title: 'Every delivery, in view.', detail: 'Your package is on its way.' },
  { title: 'Every update, right on time.', detail: 'Follow the journey from pickup to doorstep.' },
  { title: 'Track. Know. Receive.', detail: 'Welcome to Trace.' },
]

export default function SiteIntro({ isDark, onComplete }) {
  const reducedMotion = useReducedMotion()
  const [captionIndex, setCaptionIndex] = useState(0)
  const [exiting, setExiting] = useState(false)
  const [arrived, setArrived] = useState(false)

  useEffect(() => {
    if (reducedMotion) {
      onComplete()
      return undefined
    }

    const captionTimer = window.setInterval(() => {
      setCaptionIndex((index) => Math.min(index + 1, captions.length - 1))
    }, 620)
    const exitTimer = window.setTimeout(() => setExiting(true), 2050)
    const completeTimer = window.setTimeout(onComplete, 2500)

    return () => {
      window.clearInterval(captionTimer)
      window.clearTimeout(exitTimer)
      window.clearTimeout(completeTimer)
    }
  }, [onComplete, reducedMotion])

  function skipIntro() {
    setExiting(true)
    window.setTimeout(onComplete, 280)
  }

  const caption = captions[captionIndex]

  return <motion.div className={`site-intro ${isDark ? 'theme-dark' : 'theme-light'} ${exiting ? 'is-exiting' : ''}`} role="status" aria-live="polite" aria-label="Trace delivery tracking introduction" initial={reducedMotion ? false : { opacity: 1 }}>
    <button className="site-intro-skip" type="button" onClick={skipIntro}>Skip intro</button>
    <div className="site-intro-content">
      <motion.div className="site-intro-brand" initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <img className="site-intro-mark" src={isDark ? traceMarkDark : traceMarkLight} alt="" aria-hidden="true"/>
        <img className="site-intro-wordmark" src={isDark ? traceWordmarkDark : traceWordmarkLight} alt="Trace"/>
      </motion.div>

      <div className="site-intro-route" aria-hidden="true">
        <span className="site-intro-stop site-intro-origin"/>
        <span className="site-intro-route-line"/>
        <span className="site-intro-stop site-intro-destination"><MdLocationOn size={24} aria-hidden="true"/></span>
        <motion.span className={`site-intro-package ${arrived ? 'is-delivered' : ''}`} initial={reducedMotion ? { left: '96%' } : { left: '8%' }} animate={{ left: '96%' }} transition={{ duration: reducedMotion ? 0 : 1.55, delay: reducedMotion ? 0 : 0.25, ease: [0.42, 0, 0.58, 1] }} onAnimationComplete={() => setArrived(true)}>{arrived ? <motion.span key="delivered" className="site-intro-check" initial={{ scale: 0, rotate: -35 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 17 }}><Icon name="check" size={21}/></motion.span> : <Icon name="package" size={20}/>}</motion.span>
      </div>

      <motion.div className="site-intro-copy" key={caption.title} initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: 'easeOut' }}>
        <span className="site-intro-eyebrow"><i/> DELIVERY TRACKING</span>
        <h1>{caption.title}</h1>
        <p>{caption.detail}</p>
      </motion.div>
    </div>
  </motion.div>
}
