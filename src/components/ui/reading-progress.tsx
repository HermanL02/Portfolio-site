'use client';

import { motion, useScroll } from 'motion/react';

/**
 * Scroll progress for a long post: a thin bar along the top of the window.
 *
 * Bound straight to Motion's `useScroll` value, so it is frame-synced and
 * causes no React re-renders while scrolling.
 */
export function ReadingProgress() {
  const { scrollYProgress } = useScroll();

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-primary"
      style={{ scaleX: scrollYProgress }}
    />
  );
}
