import { motion, useReducedMotion } from 'motion/react'

export default function Reveal({ as = 'section', className, children, delay = 0, ...props }) {
  const reducedMotion = useReducedMotion()
  const Component = motion[as]
  return <Component className={className} initial={{ opacity: 0, y: reducedMotion ? 0 : 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: reducedMotion ? 0 : 0.9, delay: reducedMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }} {...props}>{children}</Component>
}
