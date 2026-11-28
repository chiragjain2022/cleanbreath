import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useReducedMotion } from 'motion/react';
import type { Language } from '../types';

/**
 * Custom CleanBreath "Leaf-in-Wind" SVG logo mark
 */
export function CleanBreathLogoMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Flowing wind ribbons */}
      <path
        d="M4 13.5H16.5C18.4 13.5 19.8 12.1 19.8 10.3C19.8 8.6 18.4 7.2 16.7 7.2C15.2 7.2 14.1 8.1 13.8 9.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <path
        d="M3 18.5H19.5C21.2 18.5 22.5 19.8 22.5 21.4C22.5 23 21.2 24.3 19.5 24.3C18.2 24.3 17.2 23.6 16.8 22.6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.72"
      />
      {/* Crisp botanical leaf tucked into the breeze */}
      <path
        d="M27.8 6.8C22.2 7.2 18.4 10.7 17.6 15.8C22.8 15.6 27.3 12.4 27.8 6.8Z"
        fill="currentColor"
      />
      <path
        d="M17.8 15.6C20.4 13.1 22.9 11.1 25.6 9.3"
        stroke="#0B1220"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Smooth animated number counter using Framer Motion's `animate`
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
  startFromZero = false,
  duration = 0.75,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  startFromZero?: boolean;
  duration?: number;
}) {
  const prefersReduced = useReducedMotion();
  const initialVal = startFromZero && !prefersReduced ? 0 : value;
  const [display, setDisplay] = useState(initialVal);
  const currentRef = useRef(initialVal);

  useEffect(() => {
    if (prefersReduced || !Number.isFinite(value)) {
      currentRef.current = value;
      return;
    }
    const fromVal = currentRef.current;
    const controls = animate(fromVal, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, prefersReduced, duration]);

  const activeValue = prefersReduced || !Number.isFinite(value) ? value : display;
  const formatted = Number.isFinite(activeValue)
    ? decimals > 0
      ? activeValue.toFixed(decimals)
      : Math.round(activeValue).toLocaleString()
    : '0';

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * Compact SVG Sparkline for Hero Mini Stat Tiles
 */
export function MiniSparkline({
  values,
  color,
  height = 24,
}: {
  values: number[];
  color: string;
  height?: number;
}) {
  const gradId = useId();
  const baseVal = values[0] ?? 0;
  // Render an honest flat baseline when only a single current measurement is available
  const safeValues = values.length >= 2 ? values : [baseVal, baseVal];

  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const range = Math.max(1, max - min);
  const width = 84;
  const padY = 3;

  const points = safeValues.map((v, idx) => {
    const x = (idx / (safeValues.length - 1)) * width;
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={points[points.length - 1].x}
        cy={points[points.length - 1].y}
        r="2.4"
        fill={color}
      />
    </svg>
  );
}

/**
 * Animated Lung/Leaf Plan Generation State with rotating status messages
 */
export function PlanGeneratingState({
  language,
  locationName,
}: {
  language: Language;
  locationName: string;
}) {
  const messages =
    language === 'hi'
      ? [
          `${locationName} का लाइव वायु डेटा पढ़ा जा रहा है…`,
          'आपके परिवार के सदस्यों के लिए योजना बना रहे हैं…',
          'सबसे सुरक्षित बाहरी समय और इनडोर उपाय तैयार हो रहे हैं…',
          'कम-लागत स्वच्छ विकल्प जोड़े जा रहे हैं…',
        ]
      : [
          `Reading live air data for ${locationName}…`,
          'Personalising for your family & sensitivities…',
          'Mapping safest outdoor windows & indoor air hacks…',
          'Checking local smog advisories & clean swaps…',
        ];

  const prefersReduced = useReducedMotion();
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % messages.length);
    }, 2300);
    return () => clearInterval(id);
  }, [messages.length]);

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="cb-card p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-5 min-h-[260px]"
    >
      {/* Animated Breathing Leaf-Lung Emblem */}
      <div className="relative flex items-center justify-center">
        <motion.div
          animate={
            prefersReduced
              ? { scale: 1, opacity: 0.45 }
              : { scale: [1, 1.18, 1], opacity: [0.35, 0.65, 0.35] }
          }
          transition={{ duration: 2.8, repeat: prefersReduced ? 0 : Infinity, ease: 'easeInOut' }}
          className="absolute h-20 w-20 rounded-full bg-gradient-to-tr from-emerald-400/40 via-sky-400/35 to-violet-400/30 blur-xl"
        />
        <motion.div
          animate={prefersReduced ? { scale: 1 } : { scale: [0.96, 1.06, 0.96] }}
          transition={{ duration: 2.8, repeat: prefersReduced ? 0 : Infinity, ease: 'easeInOut' }}
          className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-sky-400 text-slate-950 shadow-lg"
          style={{ boxShadow: 'var(--cb-shadow-glow-emerald)' }}
        >
          <CleanBreathLogoMark className="h-9 w-9" />
        </motion.div>
      </div>

      <div className="space-y-2 max-w-md">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          {language === 'hi' ? 'आपकी CleanBreath योजना बन रही है…' : 'Generating your CleanBreath plan…'}
        </h2>
        <div className="min-h-[24px]">
          <AnimatePresence mode="wait">
            <motion.p
              key={msgIndex}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="text-sm font-medium text-emerald-700 dark:text-emerald-300"
            >
              {messages[msgIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {/* Shimmer preview bars */}
      <div className="w-full max-w-sm space-y-2.5 pt-2">
        <div className="cb-shimmer h-2.5 w-full rounded-full" />
        <div className="cb-shimmer h-2.5 w-4/5 mx-auto rounded-full" />
        <div className="cb-shimmer h-2.5 w-3/5 mx-auto rounded-full" />
      </div>
    </div>
  );
}
