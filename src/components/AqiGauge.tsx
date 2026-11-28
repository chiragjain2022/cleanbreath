import { motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CloudFog,
  Database,
  Edit3,
  Gauge,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sun,
  Wind,
} from 'lucide-react';
import type { AirQualityData, Language } from '../types';
import {
  AQI_THRESHOLDS,
  getAqiSeverity,
  localizeAirQualitySource,
} from '../utils/airQuality';
import { getCopy } from '../utils/i18n';
import { AnimatedNumber, MiniSparkline } from './VisualPrimitives';

interface AqiGaugeProps {
  airQuality: AirQualityData;
  locationName: string;
  language: Language;
  verdictLine?: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenManual: () => void;
}

function getSeverityPillMeta(aqi: number) {
  if (aqi <= AQI_THRESHOLDS.goodMax) {
    return {
      className:
        'bg-emerald-500/15 dark:bg-emerald-400/15 border-emerald-500/35 text-emerald-800 dark:text-emerald-300',
      Icon: CheckCircle2,
    };
  }
  if (aqi <= AQI_THRESHOLDS.moderateMax) {
    return {
      className:
        'bg-amber-500/15 dark:bg-amber-400/15 border-amber-500/35 text-amber-800 dark:text-amber-300',
      Icon: AlertCircle,
    };
  }
  if (aqi <= AQI_THRESHOLDS.poorMax) {
    return {
      className:
        'bg-orange-500/15 dark:bg-orange-400/15 border-orange-500/35 text-orange-800 dark:text-orange-300',
      Icon: AlertTriangle,
    };
  }
  if (aqi <= AQI_THRESHOLDS.veryPoorMax) {
    return {
      className:
        'bg-rose-500/15 dark:bg-rose-400/15 border-rose-500/35 text-rose-800 dark:text-rose-300',
      Icon: AlertTriangle,
    };
  }
  return {
    className:
      'bg-red-600/20 dark:bg-rose-500/20 border-rose-500/45 text-red-900 dark:text-rose-200',
    Icon: ShieldAlert,
  };
}

export function AqiGauge({
  airQuality,
  locationName,
  language,
  verdictLine,
  isRefreshing,
  onRefresh,
  onOpenManual,
}: AqiGaugeProps) {
  const copy = getCopy(language);
  const aqiVal = Math.round(airQuality.usAqi);
  const severity = getAqiSeverity(aqiVal);

  // Semi-circular arc geometry (180° left-to-right, 0 to 500+ scale)
  const radius = 104;
  const cx = 134;
  const cy = 122;
  const maxScale = 500;
  const clampedRatio = Math.min(1, Math.max(0, aqiVal / maxScale));
  const halfCircumference = Math.PI * radius;
  const targetOffset = halfCircumference * (1 - clampedRatio);

  // Needle rotates from -90deg (left, AQI 0) to +90deg (right, AQI 500+)
  const needleRotationDeg = -90 + clampedRatio * 180;

  const updatedDate = new Date(airQuality.fetchedAt);
  const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
  const formatWithCityTz = (opts: Intl.DateTimeFormatOptions) => {
    if (airQuality.timezone) {
      try {
        return updatedDate.toLocaleString(locale, { ...opts, timeZone: airQuality.timezone });
      } catch {
        // Fallback to browser timezone
      }
    }
    return updatedDate.toLocaleString(locale, opts);
  };

  const formattedDate = formatWithCityTz({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const formattedTime = formatWithCityTz({
    hour: '2-digit',
    minute: '2-digit',
  });

  const severityLabel = language === 'hi' ? severity.labelHi : severity.labelEn;
  const pillMeta = getSeverityPillMeta(aqiVal);
  const SeverityIcon = pillMeta.Icon;
  const sourceLabel = localizeAirQualitySource(airQuality.source, language);
  const oneLineVerdict =
    verdictLine?.trim() ||
    (language === 'hi' ? severity.defaultVerdictHi : severity.defaultVerdictEn);

  // Sparkline series from live Open-Meteo hourly forecast (no invented fluctuations)
  const hourlySlice = (airQuality.hourly ?? []).slice(0, 12);
  const pm25Series = hourlySlice.map((h) => h.pm25);
  const pm10Series = hourlySlice.map((h) => h.pm10);
  const aqiSeries = hourlySlice.map((h) => h.usAqi);
  const no2Series = hourlySlice
    .map((h) => h.no2)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const ozoneSeries = hourlySlice
    .map((h) => h.ozone)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const peakAqi24h =
    airQuality.hourly && airQuality.hourly.length > 0
      ? Math.round(Math.max(...airQuality.hourly.map((h) => h.usAqi)))
      : aqiVal;

  const statTiles = [
    {
      id: 'pm25',
      label: 'PM2.5',
      value: airQuality.pm25.toFixed(1),
      unit: 'µg/m³',
      icon: CloudFog,
      color: '#FB7185',
      iconBg: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
      series: pm25Series.length >= 2 ? pm25Series : [airQuality.pm25],
    },
    {
      id: 'pm10',
      label: 'PM10',
      value: airQuality.pm10.toFixed(1),
      unit: 'µg/m³',
      icon: Wind,
      color: '#FBBF24',
      iconBg: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
      series: pm10Series.length >= 2 ? pm10Series : [airQuality.pm10],
    },
    {
      id: 'no2',
      label: 'NO₂',
      value: airQuality.no2 != null ? airQuality.no2.toFixed(1) : '—',
      unit: airQuality.no2 != null ? 'µg/m³' : '',
      icon: Activity,
      color: '#A78BFA',
      iconBg: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
      series:
        no2Series.length >= 2
          ? no2Series
          : airQuality.no2 != null
            ? [airQuality.no2]
            : [0],
    },
    {
      id: 'o3',
      label: language === 'hi' ? 'ओज़ोन O₃' : 'Ozone O₃',
      value: airQuality.ozone != null ? Math.round(airQuality.ozone).toString() : '—',
      unit: airQuality.ozone != null ? 'µg/m³' : '',
      icon: Sun,
      color: '#38BDF8',
      iconBg: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
      series:
        ozoneSeries.length >= 2
          ? ozoneSeries
          : airQuality.ozone != null
            ? [airQuality.ozone]
            : [0],
    },
    {
      id: 'peak',
      label:
        airQuality.europeanAqi != null
          ? 'EU AQI'
          : language === 'hi'
            ? '24घं शिखर'
            : '24h Peak',
      value: String(
        airQuality.europeanAqi != null ? Math.round(airQuality.europeanAqi) : peakAqi24h
      ),
      unit: language === 'hi' ? 'सूचकांक' : 'idx',
      icon: Gauge,
      color: '#34D399',
      iconBg: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
      series: aqiSeries.length >= 2 ? aqiSeries : [aqiVal],
    },
  ];

  const scaleTicks = [0, 100, 200, 300, 400, 500];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-label={copy.dashboard.liveAqi}
      className="print-surface cb-card-hero relative overflow-hidden p-5 sm:p-7"
    >
      {/* Subtle ambient glow aligned with current AQI severity */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full blur-3xl opacity-25 dark:opacity-30 transition-colors duration-700"
        style={{ backgroundColor: severity.gaugeColor }}
      />

      {/* Top Hero Header Row: Location + Date/Time + Quick Controls */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 pb-5 border-b cb-divider">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/20 to-sky-400/20 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
                {locationName}
              </h1>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span>{formattedTime}</span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <Database className="h-3 w-3 opacity-75" aria-hidden="true" />
                {sourceLabel}
              </span>
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={copy.controls.refreshAqi}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl cb-glass-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={onOpenManual}
            className="min-h-[44px] px-3.5 rounded-2xl cb-glass-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{language === 'hi' ? 'मैन्युअल AQI' : 'Manual'}</span>
          </motion.button>
        </div>
      </div>

      {/* Main Split: Animated Semi-Circular Gauge + Mini Stat Tiles */}
      <div className="relative mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Semi-Circular Gradient Gauge with Animated Needle */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-full max-w-[290px] flex flex-col items-center">
            <svg
              viewBox="0 0 268 156"
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`AQI ${aqiVal}, ${severityLabel}`}
            >
              <defs>
                <linearGradient id="cbHeroArcGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="28%" stopColor="#FBBF24" />
                  <stop offset="56%" stopColor="#FB923C" />
                  <stop offset="80%" stopColor="#FB7185" />
                  <stop offset="100%" stopColor="#E11D48" />
                </linearGradient>
                <filter id="cbArcGlow" x="-15%" y="-15%" width="130%" height="140%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft outer ambient track */}
              <path
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke="url(#cbHeroArcGrad)"
                strokeOpacity="0.16"
                strokeWidth="22"
                strokeLinecap="round"
              />

              {/* Base crisp track */}
              <path
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke="currentColor"
                className="text-slate-900/10 dark:text-white/10"
                strokeWidth="14"
                strokeLinecap="round"
              />

              {/* Animated Gradient Active Arc */}
              <motion.path
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke="url(#cbHeroArcGrad)"
                strokeWidth="14"
                strokeLinecap="round"
                filter="url(#cbArcGlow)"
                strokeDasharray={halfCircumference}
                initial={{ strokeDashoffset: halfCircumference }}
                animate={{ strokeDashoffset: targetOffset }}
                transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Subtle tick marks along inner arc */}
              {scaleTicks.map((tick) => {
                const rRatio = tick / maxScale;
                const theta = Math.PI * (1 - rRatio);
                const x1 = cx + (radius - 14) * Math.cos(theta);
                const y1 = cy - (radius - 14) * Math.sin(theta);
                const x2 = cx + (radius - 19) * Math.cos(theta);
                const y2 = cy - (radius - 19) * Math.sin(theta);
                return (
                  <line
                    key={tick}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="currentColor"
                    className="text-slate-400/70 dark:text-slate-500/80"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Animated Pivoting Needle Indicator */}
              <motion.g
                initial={{ rotate: -90 }}
                animate={{ rotate: needleRotationDeg }}
                transition={{ type: 'spring', stiffness: 75, damping: 14, delay: 0.12 }}
                style={{ transformOrigin: `${cx}px ${cy}px` }}
              >
                {/* Needle pointer hovering cleanly near the rim so center number stays unobstructed */}
                <line
                  x1={cx}
                  y1={cy - radius + 24}
                  x2={cx}
                  y2={cy - radius - 4}
                  stroke={severity.gaugeColor}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle
                  cx={cx}
                  cy={cy - radius}
                  r="6.5"
                  fill="#FFFFFF"
                  stroke={severity.gaugeColor}
                  strokeWidth="3.5"
                />
              </motion.g>

              {/* Scale labels */}
              <text
                x={cx - radius}
                y={cy + 22}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                0
              </text>
              <text
                x={cx + radius}
                y={cy + 22}
                textAnchor="middle"
                className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono"
              >
                500+
              </text>
            </svg>

            {/* Centered Huge Space Grotesk AQI Readout */}
            <div
              data-testid="hero-aqi-readout"
              className="absolute bottom-7 inset-x-0 flex flex-col items-center text-center pointer-events-none"
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600 dark:text-slate-300">
                US AQI
              </span>
              <AnimatedNumber
                value={aqiVal}
                startFromZero
                duration={1.15}
                className="font-number text-6xl sm:text-[64px] font-bold leading-none text-slate-900 dark:text-white mt-0.5"
              />
            </div>
          </div>

          {/* Severity-Coloured Verdict Pill Below the Gauge (Icon + Text + Color) */}
          <div
            className={`mt-1 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-semibold max-w-full ${pillMeta.className}`}
          >
            <SeverityIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate sm:whitespace-normal text-center leading-snug">
              <strong className="font-bold">{severityLabel}:</strong> {oneLineVerdict}
            </span>
          </div>
        </div>

        {/* Right: Mini Stat Tiles Grid (PM2.5, PM10, NO2, O3, EU AQI/Peak) with Sparklines */}
        <div className="lg:col-span-7 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {statTiles.map((tile, idx) => {
              const Icon = tile.icon;
              return (
                <motion.div
                  key={tile.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.06 * idx, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -2 }}
                  className={`cb-card-sub p-3.5 flex flex-col justify-between gap-2.5 transition-all hover:border-slate-900/15 dark:hover:border-white/20 ${
                    idx === 0 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                      {tile.label}
                    </span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${tile.iconBg}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-number text-2xl font-bold text-slate-900 dark:text-white leading-none">
                      {tile.value}
                    </span>
                    {tile.unit && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {tile.unit}
                      </span>
                    )}
                  </div>

                  <div className="pt-0.5">
                    <MiniSparkline values={tile.series} color={tile.color} height={22} />
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile Data Source Attribution */}
          <p className="sm:hidden text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5 pt-1">
            <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              {sourceLabel} · {formattedTime}
            </span>
          </p>
        </div>
      </div>

      {/* Screen-reader data table alternative for the SVG AQI gauge and pollutant sparklines */}
      <div className="sr-only">
        <table>
          <caption>
            {locationName} — {copy.dashboard.liveAqi} ({severityLabel})
          </caption>
          <thead>
            <tr>
              <th scope="col">{language === 'hi' ? 'मापदंड' : 'Metric'}</th>
              <th scope="col">{language === 'hi' ? 'मान' : 'Reading'}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>US AQI</td>
              <td>
                {aqiVal} ({severityLabel})
              </td>
            </tr>
            {statTiles.map((tile) => (
              <tr key={`sr-${tile.id}`}>
                <td>{tile.label}</td>
                <td>
                  {tile.value}
                  {tile.unit ? ` ${tile.unit}` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}
