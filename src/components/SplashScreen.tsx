import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KiddsupLogo } from './KiddsupLogo';
import { soundEngine } from '../lib/soundEngine';

interface SplashScreenProps {
  visible: boolean;
  onComplete: () => void;
}

export function SplashScreen({ visible, onComplete }: SplashScreenProps) {
  useEffect(() => {
    if (!visible) return;
    soundEngine.playStartupChime();
    const timer = window.setTimeout(onComplete, 1850);
    return () => window.clearTimeout(timer);
  }, [visible, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="kiddsup-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => {
            soundEngine.playTap();
            onComplete();
          }}
          className="fixed inset-0 z-50 kidds-canvas flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden"
        >
          {/* Ambient frosted backdrop glow */}
          <div className="absolute inset-0 backdrop-blur-2xl bg-white/30 dark:bg-slate-950/45" />

          {/* Rippling rings */}
          <div className="relative flex items-center justify-center">
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: [0.65, 2.35], opacity: [0.55, 0] }}
              transition={{ duration: 1.55, repeat: Infinity, ease: 'easeOut' }}
              className="absolute w-32 h-32 rounded-full border border-emerald-500/60 dark:border-emerald-400/45"
            />
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: [0.65, 2.6], opacity: [0.42, 0] }}
              transition={{ duration: 1.55, delay: 0.45, repeat: Infinity, ease: 'easeOut' }}
              className="absolute w-32 h-32 rounded-full border border-lime-500/55 dark:border-amber-400/40"
            />

            {/* Elastic logo drop */}
            <motion.div
              initial={{ y: -140, scale: 0.55, rotate: -14, opacity: 0 }}
              animate={{ y: 0, scale: [1, 1.06, 1], rotate: 0, opacity: 1 }}
              transition={{
                y: { type: 'spring', stiffness: 260, damping: 15, mass: 1.05 },
                rotate: { type: 'spring', stiffness: 220, damping: 14 },
                opacity: { duration: 0.25 },
                scale: { delay: 0.5, duration: 1.1, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
              }}
              className="relative z-10 p-4 rounded-[34px] liquid-glass-strong shadow-2xl shadow-emerald-600/25"
            >
              <KiddsupLogo size={92} glow />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32, type: 'spring', stiffness: 240, damping: 20 }}
            className="relative z-10 mt-7 text-center"
          >
            <h1 className="font-display text-4xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-700 via-emerald-500 to-amber-500 dark:from-emerald-300 dark:via-lime-300 dark:to-amber-300 bg-clip-text text-transparent">
              Kiddsup
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
              Uganda&apos;s stories, events &amp; live chats
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
