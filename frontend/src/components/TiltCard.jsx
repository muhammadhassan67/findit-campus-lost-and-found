import { useState } from 'react';
import { motion } from 'framer-motion';

export default function TiltCard({ children, className = '', onClick, delay = 0 }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 7, ry: x * 7 });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0 });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      whileHover={{ y: -5, scale: 1.015 }}
      whileTap={{ scale: 0.99 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        transformPerspective: 900,
        rotateX: tilt.rx,
        rotateY: tilt.ry,
      }}
      className={`glass-shine ${className}`}
    >
      {children}
    </motion.div>
  );
}
