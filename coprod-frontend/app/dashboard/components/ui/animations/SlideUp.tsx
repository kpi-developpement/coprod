"use client";

import { motion } from "framer-motion";
import { ReactNode, Ref } from "react";

interface SlideUpProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  offset?: number;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export default function SlideUp({
  children,
  delay = 0,
  duration = 0.35,
  offset = 14,
  className,
  ref,
}: SlideUpProps) {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: offset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}