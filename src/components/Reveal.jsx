import { motion } from 'motion/react';
import { useReducedMotion } from '../hooks/useOnline.js';

/** Mask-slide reveal (no opacity fade): content rises out of an overflow-hidden line. */
export default function Reveal({ children, delay = 0, className = '', as = 'div', inner = '' }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.div;
  return (
    <div className={`overflow-hidden ${className}`}>
      <Tag
        className={inner}
        initial={reduce ? false : { y: '110%' }}
        animate={{ y: 0 }}
        transition={{ duration: reduce ? 0.001 : 0.9, ease: [0.2, 0.8, 0.2, 1], delay: reduce ? 0 : delay }}
      >
        {children}
      </Tag>
    </div>
  );
}
