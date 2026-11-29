import { useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { AQI_THRESHOLDS } from '@/utils/airQuality';

interface AtmosphereBackgroundProps {
  aqi: number;
}

interface ParticleSpec {
  id: number;
  left: string;
  top: string;
  size: number;
  dx: string;
  dur: string;
  delay: string;
  opacity: number;
}

function getAtmospherePalette(aqi: number) {
  if (aqi <= AQI_THRESHOLDS.goodMax) {
    return {
      orb1: 'radial-gradient(circle, rgba(52,211,153,0.32) 0%, rgba(56,189,248,0.12) 48%, transparent 72%)',
      orb2: 'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(52,211,153,0.10) 52%, transparent 72%)',
      orb3: 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 70%)',
      particleColor: 'rgba(52, 211, 153, 0.55)',
      count: 10,
      baseOpacity: 0.26,
    };
  }
  if (aqi <= AQI_THRESHOLDS.moderateMax) {
    return {
      orb1: 'radial-gradient(circle, rgba(52,211,153,0.22) 0%, rgba(251,191,36,0.16) 50%, transparent 72%)',
      orb2: 'radial-gradient(circle, rgba(251,191,36,0.26) 0%, rgba(56,189,248,0.10) 52%, transparent 72%)',
      orb3: 'radial-gradient(circle, rgba(56,189,248,0.20) 0%, transparent 70%)',
      particleColor: 'rgba(251, 191, 36, 0.55)',
      count: 16,
      baseOpacity: 0.3,
    };
  }
  if (aqi <= AQI_THRESHOLDS.poorMax) {
    return {
      orb1: 'radial-gradient(circle, rgba(251,191,36,0.32) 0%, rgba(251,146,60,0.16) 52%, transparent 72%)',
      orb2: 'radial-gradient(circle, rgba(249,115,22,0.24) 0%, rgba(251,191,36,0.12) 52%, transparent 72%)',
      orb3: 'radial-gradient(circle, rgba(251,113,133,0.18) 0%, transparent 70%)',
      particleColor: 'rgba(251, 191, 36, 0.62)',
      count: 24,
      baseOpacity: 0.36,
    };
  }
  if (aqi <= AQI_THRESHOLDS.veryPoorMax) {
    return {
      orb1: 'radial-gradient(circle, rgba(251,113,133,0.34) 0%, rgba(249,115,22,0.16) 52%, transparent 72%)',
      orb2: 'radial-gradient(circle, rgba(167,139,250,0.26) 0%, rgba(251,113,133,0.12) 52%, transparent 72%)',
      orb3: 'radial-gradient(circle, rgba(251,191,36,0.18) 0%, transparent 70%)',
      particleColor: 'rgba(251, 113, 133, 0.58)',
      count: 30,
      baseOpacity: 0.42,
    };
  }
  return {
    orb1: 'radial-gradient(circle, rgba(225,29,72,0.38) 0%, rgba(167,139,250,0.22) 52%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(139,92,246,0.32) 0%, rgba(251,113,133,0.18) 52%, transparent 72%)',
    orb3: 'radial-gradient(circle, rgba(190,18,60,0.28) 0%, transparent 70%)',
    particleColor: 'rgba(251, 113, 133, 0.68)',
    count: 38,
    baseOpacity: 0.48,
  };
}

export function AtmosphereBackground({ aqi }: AtmosphereBackgroundProps) {
  const prefersReduced = useReducedMotion();
  const [lowPowerMode, setLowPowerMode] = useState(false);

  // Reduce particle density on narrow mobile viewports or low-core phones for smooth 60fps
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const evaluate = () => {
      const narrow = window.innerWidth < 768;
      const lowCores =
        typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
      setLowPowerMode(narrow || lowCores);
    };
    evaluate();
    window.addEventListener('resize', evaluate, { passive: true });
    return () => window.removeEventListener('resize', evaluate);
  }, []);

  const palette = getAtmospherePalette(aqi);
  const effectiveCount = prefersReduced
    ? 0
    : lowPowerMode
      ? Math.max(6, Math.round(palette.count * 0.45))
      : palette.count;

  const particles = useMemo<ParticleSpec[]>(() => {
    const list: ParticleSpec[] = [];
    for (let i = 0; i < effectiveCount; i += 1) {
      const s1 = ((i * 73 + 19) % 97) / 97;
      const s2 = ((i * 41 + 31) % 89) / 89;
      const s3 = ((i * 59 + 13) % 83) / 83;
      list.push({
        id: i,
        left: `${(s1 * 96 + 2).toFixed(1)}%`,
        top: `${(s2 * 92 + 4).toFixed(1)}%`,
        size: 2 + Math.round(s3 * 3),
        dx: `${Math.round((s3 - 0.5) * 44)}px`,
        dur: `${15 + Math.round(s1 * 14)}s`,
        delay: `-${(s2 * 18).toFixed(1)}s`,
        opacity: Number((palette.baseOpacity * (0.45 + s3 * 0.55)).toFixed(2)),
      });
    }
    return list;
  }, [effectiveCount, palette.baseOpacity]);

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: 'var(--cb-bg)' }}
    >
      {/* Layered Blurred Drifting Gradient Orbs (GPU transform-only) */}
      <div
        className="cb-orb-1 absolute -top-[18%] -left-[12%] h-[62vw] w-[62vw] min-h-[420px] min-w-[420px] max-h-[820px] max-w-[820px] rounded-full blur-3xl opacity-85 dark:opacity-100 will-change-transform"
        style={{ background: palette.orb1 }}
      />
      <div
        className="cb-orb-2 absolute top-[18%] -right-[14%] h-[58vw] w-[58vw] min-h-[380px] min-w-[380px] max-h-[780px] max-w-[780px] rounded-full blur-3xl opacity-80 dark:opacity-95 will-change-transform"
        style={{ background: palette.orb2 }}
      />
      <div
        className="cb-orb-3 absolute -bottom-[22%] left-[22%] h-[52vw] w-[52vw] min-h-[340px] min-w-[340px] max-h-[700px] max-w-[700px] rounded-full blur-3xl opacity-75 dark:opacity-90 will-change-transform"
        style={{ background: palette.orb3 }}
      />

      {/* Floating Atmospheric Particles (scaled for device capability & AQI) */}
      {particles.length > 0 && (
        <div className="absolute inset-0">
          {particles.map((p) => (
            <span
              key={p.id}
              className="cb-particle absolute rounded-full will-change-transform"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: palette.particleColor,
                  '--p-dx': p.dx,
                  '--p-dur': p.dur,
                  '--p-delay': p.delay,
                  '--p-opacity': p.opacity,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Subtle Film Grain / Atmospheric Noise Texture */}
      <div className="cb-noise-overlay absolute inset-0 opacity-[0.035] dark:opacity-[0.045] mix-blend-overlay" />
    </div>
  );
}
