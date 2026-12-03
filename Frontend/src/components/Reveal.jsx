import { motion, useReducedMotion } from 'motion/react'

export default function Reveal({ as = 'section', className, children, delay = 0, direction = 'bottom', ...props }) {
  const reducedMotion = useReducedMotion()
  const Component = motion[as]
  const offsets = { left: { x: -34, y: 0 }, right: { x: 34, y: 0 }, top: { x: 0, y: -28 }, bottom: { x: 0, y: 28 } }
  const offset = offsets[direction] || offsets.bottom
  return <Component className={className} initial={{ opacity: 0, x: reducedMotion ? 0 : offset.x, y: reducedMotion ? 0 : offset.y }} whileInView={{ opacity: 1, x: 0, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: reducedMotion ? 0 : 0.9, delay: reducedMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }} {...props}>{children}</Component>
}
