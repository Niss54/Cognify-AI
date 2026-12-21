'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import RotatingText from '@/components/ui/rotating-text';

export const SPLASH_STORAGE_KEY = 'cognify_splash_seen';

const SPLASH_WORDS = ['Smarter', 'Visually', 'Interactively'];
const SPLASH_ROTATION_MS = 850;
const SPLASH_DURATION_MS = 2550;
const SPLASH_REDUCED_MS = 650;

export function AppSplashLoader() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_STORAGE_KEY, '1');
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    setVisible(false);
  }, []);

  useEffect(() => {
    let alreadySeen = false;
    try {
      alreadySeen =
        sessionStorage.getItem(SPLASH_STORAGE_KEY) === '1' ||
        document.documentElement.getAttribute('data-splash-done') === '1';
    } catch {
      alreadySeen = false;
    }

    if (alreadySeen) {
      const frame = requestAnimationFrame(() => setVisible(false));
      return () => cancelAnimationFrame(frame);
    }

    const duration = reduceMotion ? SPLASH_REDUCED_MS : SPLASH_DURATION_MS;
    const timer = setTimeout(dismiss, duration);
    return () => clearTimeout(timer);
  }, [dismiss, reduceMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          id="cognify-splash"
          key="cognify-splash"
          role="status"
          aria-live="polite"
          aria-label="Loading Cognify AI"
          onClick={dismiss}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#f8f9fc] px-6 text-[#141625] select-none dark:bg-[#171719] dark:text-[#ececec]"
        >
          {/* Ambient violet glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-72 w-72 rounded-full bg-[#722ed1]/15 blur-3xl dark:bg-[#8b47ea]/20"
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Hexagon mark */}
            <motion.div
              initial={reduceMotion ? false : { scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#171717] p-2.5 shadow-lg ring-1 ring-black/10 dark:bg-[#232326] dark:ring-white/10"
            >
              <img
                src="/icons/icon-192.png"
                alt="Cognify AI"
                width={48}
                height={48}
                className="h-full w-full rounded-lg object-contain"
              />
            </motion.div>

            {/* Brand name */}
            <p className="text-sm font-semibold tracking-wider uppercase text-[#525870] dark:text-[#a1a1aa]">
              Cognify AI
            </p>

            {/* Rotating tagline */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-2xl font-bold tracking-tight sm:text-4xl">
              <span>Learn</span>
              <RotatingText
                texts={SPLASH_WORDS}
                effect="slide"
                direction="up"
                highlight={true}
                highlightColor="#722ed1"
                staggerFrom="last"
                staggerDuration={0.025}
                splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1"
                rotationInterval={SPLASH_ROTATION_MS}
                mainClassName="rounded-lg px-3 py-0.5 font-extrabold shadow-sm"
              />
            </div>

            {/* Slim loading bar */}
            <div className="mt-8 h-1 w-44 overflow-hidden rounded-full bg-[#e4e7f0] dark:bg-white/10">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: (reduceMotion ? SPLASH_REDUCED_MS : SPLASH_DURATION_MS) / 1000,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformOrigin: 'left center' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#722ed1] via-[#9333ea] to-[#8b47ea]"
              />
            </div>

            <p className="mt-3 text-xs text-[#6b7280] dark:text-[#71717a]">
              Tap anywhere to continue
            </p>
          </div>

          <span className="absolute bottom-6 text-[11px] font-medium tracking-wide text-[#6b7280]/80 dark:text-[#71717a]/80">
            Built by NISS
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
