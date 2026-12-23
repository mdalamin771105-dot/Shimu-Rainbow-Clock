import { useEffect, useId, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { ClockSettings } from '../types';
import { DhakaTimeSnapshot, getDhakaTime, pad2, toBengaliDigits } from '../utils/bengaliTime';
import { LiveWeatherData, isDaytimeFromSchedule } from '../utils/liveWeather';
import { DailyPrayerSchedule, computeDailyPrayerTimes } from '../utils/prayerTimes';

interface AnalogClockProps {
  settings: ClockSettings;
  snapshot?: DhakaTimeSnapshot;
  sizePx?: number;
  compact?: boolean;
  className?: string;
  compassHeading?: number;
  prayerSchedule?: DailyPrayerSchedule;
  weather?: LiveWeatherData | null;
}

const NUMERALS_BN = ['১২', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '১০', '১১'];
const NUMERALS_EN = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];

const RING_RADIUS = 178;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const TEXT_ORBIT_RADIUS = 210;

const ORBIT_SPARKLES = [
  { angleDeg: -28, rOffset: -4, size: 2.2, delay: '0s' },
  { angleDeg: -20, rOffset: 8, size: 1.7, delay: '0.5s' },
  { angleDeg: 20, rOffset: -5, size: 1.9, delay: '0.9s' },
  { angleDeg: 29, rOffset: 6, size: 2.3, delay: '1.3s' },
] as const;

const CARDINAL_POINTS = [
  { deg: 0, label: 'উ', color: '#f87171' },
  { deg: 90, label: 'পূ', color: '#fbbf24' },
  { deg: 180, label: 'দ', color: '#d4d4d8' },
  { deg: 270, label: 'প', color: '#38bdf8' },
] as const;

export function AnalogClock({
  settings,
  snapshot: externalSnapshot,
  sizePx = 420,
  compact = false,
  className = '',
  compassHeading = 0,
  prayerSchedule,
  weather = null,
}: AnalogClockProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const orbitPathId = `shimuOrbitPath-${rawId}`;
  const rainbowGradId = `shimuOrbitRainbow-${rawId}`;
  const rainbowGlowId = `shimuOrbitGlow-${rawId}`;
  const dialClipId = `shimuDialClip-${rawId}`;

  const hourHandRef = useRef<SVGGElement>(null);
  const minuteHandRef = useRef<SVGGElement>(null);
  const secondHandRef = useRef<SVGGElement>(null);
  const progressCircleRef = useRef<SVGCircleElement>(null);
  const rainbowOrbitRef = useRef<SVGGElement>(null);
  const digitalTextRef = useRef<HTMLDivElement>(null);
  const dateTextRef = useRef<HTMLDivElement>(null);
  const banglaDateTextRef = useRef<HTMLDivElement>(null);
  const hijriDateRef = useRef<HTMLDivElement>(null);
  const currentPrayerRef = useRef<HTMLDivElement>(null);
  const nextPrayerRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef(settings);
  const prayerScheduleRef = useRef(prayerSchedule);
  const [fallbackIsDay, setFallbackIsDay] = useState<boolean>(() =>
    isDaytimeFromSchedule(externalSnapshot ?? getDhakaTime(), prayerSchedule)
  );

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    prayerScheduleRef.current = prayerSchedule;
  }, [prayerSchedule]);

  // Direct DOM/SVG attribute updates inside rAF for silky 60fps sweep without React re-renders
  useEffect(() => {
    let rafId = 0;

    const applySnapshot = (snap: DhakaTimeSnapshot) => {
      const cfg = settingsRef.current;
      const hourDeg = ((snap.hours12 % 12) + snap.minutes / 60 + snap.fractionalSeconds / 3600) * 30;
      const minDeg = (snap.minutes + snap.fractionalSeconds / 60) * 6;
      const secDeg = snap.seconds * 6;

      if (hourHandRef.current) {
        hourHandRef.current.setAttribute('transform', `rotate(${hourDeg.toFixed(3)} 200 200)`);
      }
      if (minuteHandRef.current) {
        minuteHandRef.current.setAttribute('transform', `rotate(${minDeg.toFixed(3)} 200 200)`);
      }
      if (secondHandRef.current) {
        secondHandRef.current.setAttribute('transform', `rotate(${secDeg.toFixed(3)} 200 200)`);
      }
      const remainingFraction = Math.max(0, Math.min(1, snap.remainingSeconds / 60));
      const elapsedFraction = 1 - remainingFraction;
      if (progressCircleRef.current) {
        // Deplete clockwise from 12 o'clock -> 3 -> 6 -> 9 -> 12, resetting cleanly at :00
        const dashOffset = -RING_CIRCUMFERENCE * elapsedFraction;
        progressCircleRef.current.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
      }
      if (rainbowOrbitRef.current) {
        const mode = cfg.mottoOrbitMode ?? 'red_ring';
        const orbitDeg =
          mode === 'static'
            ? 0
            : mode === 'clockwise'
            ? snap.fractionalSeconds * 6
            : elapsedFraction * 360;
        rainbowOrbitRef.current.setAttribute('transform', `rotate(${orbitDeg.toFixed(2)} 200 200)`);
      }
      if (digitalTextRef.current) {
        const text = cfg.useBengaliDigits ? `${snap.periodBn} ${snap.timeFormattedBn}` : snap.timeFormattedEn;
        if (digitalTextRef.current.textContent !== text) {
          digitalTextRef.current.textContent = text;
        }
      }
      if (dateTextRef.current) {
        const dateStr = cfg.useBengaliDigits
          ? `${snap.weekdayBn}, ${toBengaliDigits(snap.day)} ${snap.monthBn}`
          : `${snap.day} ${new Date(snap.year, snap.monthIndex, snap.day).toLocaleString('en-US', { month: 'short' })}`;
        if (dateTextRef.current.textContent !== dateStr) {
          dateTextRef.current.textContent = dateStr;
        }
      }
      if (banglaDateTextRef.current) {
        const bnCalStr = snap.banglaDate.shortFormatted;
        if (banglaDateTextRef.current.textContent !== bnCalStr) {
          banglaDateTextRef.current.textContent = bnCalStr;
        }
      }

      if (hijriDateRef.current) {
        const hijriText = snap.hijriDate.fullFormatted;
        if (hijriDateRef.current.textContent !== hijriText) {
          hijriDateRef.current.textContent = hijriText;
        }
      }

      const activeSchedule =
        prayerScheduleRef.current ?? computeDailyPrayerTimes(snap, 23.8103, 90.4125, 6);
      const currentEntry =
        activeSchedule.times.find((t) => t.id === activeSchedule.currentPrayerId) ??
        activeSchedule.times[0];
      const nextEntry = activeSchedule.nextPrayer;

      // Determine accurate end time for current prayer (Fajr ends at Sunrise)
      const sunriseEntry = activeSchedule.times.find((t) => t.id === 'sunrise');
      const endEntry =
        currentEntry.id === 'fajr' && sunriseEntry ? sunriseEntry : nextEntry;

      const formatShort12h = (h24: number, min: number, useBn: boolean) => {
        const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
        const raw = `${pad2(h12)}:${pad2(min)}`;
        return useBn ? toBengaliDigits(raw) : raw;
      };

      if (currentPrayerRef.current) {
        const startStr = formatShort12h(currentEntry.hour24, currentEntry.minute, cfg.useBengaliDigits);
        const endStr = formatShort12h(endEntry.hour24, endEntry.minute, cfg.useBengaliDigits);
        const currText = cfg.useBengaliDigits
          ? `এখন ${currentEntry.nameBn} চলছে: ${startStr}–${endStr}`
          : `Now ${currentEntry.nameEn}: ${startStr}–${endStr}`;
        if (currentPrayerRef.current.textContent !== currText) {
          currentPrayerRef.current.textContent = currText;
        }
      }
      if (nextPrayerRef.current) {
        const remain = cfg.useBengaliDigits
          ? activeSchedule.countdownTextBn
          : activeSchedule.countdownTextEn;
        const nextText = cfg.useBengaliDigits
          ? `পরবর্তী ${nextEntry.nameBn} শুরু হতে ${remain} বাকি`
          : `Next ${nextEntry.nameEn} in ${remain}`;
        if (nextPrayerRef.current.textContent !== nextText) {
          nextPrayerRef.current.textContent = nextText;
        }
      }

      const currentIsDay = isDaytimeFromSchedule(snap, activeSchedule);
      setFallbackIsDay((prev) => (prev === currentIsDay ? prev : currentIsDay));
    };

    if (externalSnapshot) {
      applySnapshot(externalSnapshot);
      return;
    }

    const tick = () => {
      applySnapshot(getDhakaTime());
      rafId = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(rafId);
  }, [externalSnapshot]);

  const numerals = settings.useBengaliDigits ? NUMERALS_BN : NUMERALS_EN;
  const scaledSize = Math.round(sizePx * (compact ? 1 : settings.clockSize / 100));
  const brightnessFilter = `brightness(${Math.max(40, Math.min(120, settings.brightness)) / 100})`;
  const orbitSvgFontSize = Math.max(12, Math.min(24, settings.rainbowFontSize));

  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        width: `${scaledSize}px`,
        height: `${scaledSize}px`,
        maxWidth: '100%',
        aspectRatio: '1 / 1',
        filter: brightnessFilter,
      }}
      aria-label="Shimu Rainbow Clock analog face"
    >
      {/* Subtle outer shadow halo */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          boxShadow: `0 24px 64px rgba(0,0,0,0.68), 0 0 0 1px rgba(255,255,255,0.06)`,
        }}
      />

      <svg
        viewBox="0 0 400 400"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Bangladesh Local Time Analog Clock"
      >
        <defs>
          <radialGradient id="shimuDialGloss" cx="50%" cy="32%" r="65%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.09)" />
            <stop offset="52%" stopColor="rgba(255,255,255,0.02)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.34)" />
          </radialGradient>
          <filter id="countdownGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={rainbowGlowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={rainbowGradId} x1="0%" y1="0%" x2="100%" y2="0%" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="16%" stopColor="#6366f1" />
            <stop offset="33%" stopColor="#3b82f6" />
            <stop offset="50%" stopColor="#22c55e" />
            <stop offset="66%" stopColor="#eab308" />
            <stop offset="83%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
            {settings.rainbowAnimation && (
              <animateTransform
                attributeName="gradientTransform"
                type="rotate"
                from="0 200 200"
                to="360 200 200"
                dur="4.5s"
                repeatCount="indefinite"
              />
            )}
          </linearGradient>
          <path
            id={orbitPathId}
            d={`M 200,${200 + TEXT_ORBIT_RADIUS} A ${TEXT_ORBIT_RADIUS},${TEXT_ORBIT_RADIUS} 0 1,1 200,${200 - TEXT_ORBIT_RADIUS} A ${TEXT_ORBIT_RADIUS},${TEXT_ORBIT_RADIUS} 0 1,1 200,${200 + TEXT_ORBIT_RADIUS}`}
          />
          <clipPath id={dialClipId}>
            <circle cx="200" cy="200" r="191" />
          </clipPath>
        </defs>

        {/* Outer metallic bezel */}
        <circle
          cx="200"
          cy="200"
          r="194"
          fill={settings.backgroundColor}
          stroke={settings.borderColor}
          strokeWidth="6"
        />

        {/* Custom user photo clipped inside the circular dial */}
        {settings.dialImageDataUrl && (
          <g clipPath={`url(#${dialClipId})`}>
            <image
              href={settings.dialImageDataUrl}
              x="9"
              y="9"
              width="382"
              height="382"
              preserveAspectRatio="xMidYMid slice"
              opacity={Math.max(0.15, Math.min(1, settings.dialImageOpacity ?? 0.55))}
              transform={`translate(200 200) scale(${Math.max(1, Math.min(2.2, settings.dialImageScale ?? 1))}) translate(-200 -200)`}
            />
            <circle cx="200" cy="200" r="191" fill="rgba(9,9,11,0.35)" />
          </g>
        )}

        {/* Subtle dial radial depth */}
        <circle cx="200" cy="200" r="191" fill="url(#shimuDialGloss)" />

        {/* Inner hairline ring */}
        <circle
          cx="200"
          cy="200"
          r="164"
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
        />

        {/* Countdown track */}
        <circle
          cx="200"
          cy="200"
          r={RING_RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="9"
        />

        {/* Smooth Red Circular Countdown Progress Arc (rotates so it starts at 12 o'clock) */}
        <circle
          ref={progressCircleRef}
          cx="200"
          cy="200"
          r={RING_RADIUS}
          fill="none"
          stroke={settings.progressRingColor}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={0}
          transform="rotate(-90 200 200)"
          filter="url(#countdownGlow)"
        />

        {/* 60 precision tick marks */}
        {Array.from({ length: 60 }, (_, i) => {
          const angle = (i * Math.PI) / 30 - Math.PI / 2;
          const isHour = i % 5 === 0;
          const inner = isHour ? 148 : 155;
          const outer = 162;
          const x1 = 200 + Math.cos(angle) * inner;
          const y1 = 200 + Math.sin(angle) * inner;
          const x2 = 200 + Math.cos(angle) * outer;
          const y2 = 200 + Math.sin(angle) * outer;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isHour ? 'rgba(244,244,246,0.88)' : 'rgba(244,244,246,0.28)'}
              strokeWidth={isHour ? 2.6 : 1.15}
              strokeLinecap="round"
            />
          );
        })}

        {/* Hour numerals */}
        {numerals.map((label, i) => {
          const angle = (i * Math.PI) / 6 - Math.PI / 2;
          const radius = 128;
          const x = 200 + Math.cos(angle) * radius;
          const y = 200 + Math.sin(angle) * radius;
          return (
            <text
              key={i}
              x={x}
              y={y}
              fill="#f4f4f6"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={settings.useBengaliDigits ? 24 : 19}
              fontWeight="700"
              className={settings.useBengaliDigits ? 'font-bengali-num' : 'font-display'}
            >
              {label}
            </text>
          );
        })}

        {/* Live East-West-North-South + Qibla Compass Ring inside the dial */}
        <polygon
          points="200,87 196.5,93 203.5,93"
          fill="#ef4444"
          opacity="0.9"
        />
        <g
          transform={`rotate(${-compassHeading} 200 200)`}
          style={{ transition: 'transform 120ms linear' }}
        >
          <circle
            cx="200"
            cy="200"
            r="104"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1"
            strokeDasharray="2 5"
          />
          {[45, 135, 225, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180 - Math.PI / 2;
            return (
              <line
                key={deg}
                x1={200 + Math.cos(rad) * 100}
                y1={200 + Math.sin(rad) * 100}
                x2={200 + Math.cos(rad) * 108}
                y2={200 + Math.sin(rad) * 108}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1"
              />
            );
          })}
          {/* Qibla indicator dot on compass ring */}
          {(() => {
            const qDeg = prayerSchedule?.qiblaBearingDeg ?? 277.6;
            const qRad = (qDeg * Math.PI) / 180 - Math.PI / 2;
            const qx = 200 + Math.cos(qRad) * 104;
            const qy = 200 + Math.sin(qRad) * 104;
            return (
              <g>
                <circle cx={qx} cy={qy} r="4" fill="#10b981" stroke="#09090b" strokeWidth="1.2" />
              </g>
            );
          })()}
          {CARDINAL_POINTS.map((c) => {
            const rad = (c.deg * Math.PI) / 180 - Math.PI / 2;
            const cx = 200 + Math.cos(rad) * 104;
            const cy = 200 + Math.sin(rad) * 104;
            return (
              <g key={c.label} transform={`rotate(${compassHeading} ${cx} ${cy})`}>
                <circle cx={cx} cy={cy} r="7.5" fill="rgba(9,9,11,0.78)" stroke={c.color} strokeWidth="0.6" strokeOpacity="0.45" />
                <text
                  x={cx}
                  y={cy}
                  fill={c.color}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-bengali"
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* Hour Hand */}
        <g ref={hourHandRef}>
          <line
            x1="200"
            y1="214"
            x2="200"
            y2="112"
            stroke={settings.hourHandColor}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
        </g>

        {/* Minute Hand */}
        <g ref={minuteHandRef}>
          <line
            x1="200"
            y1="220"
            x2="200"
            y2="74"
            stroke={settings.minuteHandColor}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </g>

        {/* Ticking (step-by-step) Second Hand */}
        <g ref={secondHandRef}>
          <line
            x1="200"
            y1="234"
            x2="200"
            y2="50"
            stroke={settings.secondHandColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="200" cy="234" r="4" fill={settings.secondHandColor} />
        </g>

        {/* Center Pivot Pin */}
        <circle cx="200" cy="200" r="8.5" fill={settings.hourHandColor} />
        <circle cx="200" cy="200" r="3.6" fill={settings.secondHandColor} />
        {/* Orbiting Rainbow Glowing Text ("এখনই শুরু করো! Shimu") moving together with the red countdown tip */}
        <g ref={rainbowOrbitRef} transform="rotate(0 200 200)">
          {settings.showSparkles &&
            settings.rainbowAnimation &&
            ORBIT_SPARKLES.map((sp, idx) => {
              const rad = (sp.angleDeg * Math.PI) / 180 - Math.PI / 2;
              const sr = TEXT_ORBIT_RADIUS + sp.rOffset;
              const sx = 200 + Math.cos(rad) * sr;
              const sy = 200 + Math.sin(rad) * sr;
              return (
                <circle
                  key={idx}
                  cx={sx}
                  cy={sy}
                  r={sp.size}
                  fill="#fef08a"
                  className="sparkle-dot"
                  style={{ animationDelay: sp.delay, transformOrigin: `${sx}px ${sy}px` }}
                />
              );
            })}
          <text
            fill={settings.rainbowAnimation ? `url(#${rainbowGradId})` : (settings.mottoSolidColor ?? '#fb7185')}
            fontSize={orbitSvgFontSize}
            fontWeight="700"
            className="font-bengali"
            letterSpacing="0.5px"
            filter={settings.rainbowAnimation ? `url(#${rainbowGlowId})` : undefined}
          >
            <textPath href={`#${orbitPathId}`} startOffset="50%" textAnchor="middle">
              {(settings.mottoText ?? 'এখনই শুরু করো! Shimu').trim() || 'এখনই শুরু করো! Shimu'}
            </textPath>
          </text>
        </g>
      </svg>

      {/* Live Temperature & Day/Night Sun/Moon Indicator inside left side of the dial */}
      {(() => {
        const isDayNow = weather ? weather.isDay : fallbackIsDay;
        const iconSize = Math.max(10, Math.round(scaledSize * 0.052));
        const tempSize = Math.max(6.5, Math.round(scaledSize * 0.031 * 10) / 10);
        const roundedTemp = weather ? Math.round(weather.temperatureC) : null;
        const tempLabel =
          roundedTemp === null
            ? '--°'
            : settings.useBengaliDigits
            ? `${toBengaliDigits(String(roundedTemp))}°`
            : `${roundedTemp}°`;
        return (
          <div
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full"
            style={{
              left: '33%',
              top: '50%',
              width: `${Math.max(24, Math.round(scaledSize * 0.115))}px`,
              height: `${Math.max(24, Math.round(scaledSize * 0.115))}px`,
              background: isDayNow
                ? 'radial-gradient(circle, rgba(251,191,36,0.16) 0%, rgba(9,9,11,0.52) 72%, rgba(9,9,11,0) 100%)'
                : 'radial-gradient(circle, rgba(125,211,252,0.16) 0%, rgba(9,9,11,0.58) 72%, rgba(9,9,11,0) 100%)',
            }}
            aria-label={
              roundedTemp === null
                ? isDayNow
                  ? 'Daytime live temperature loading'
                  : 'Nighttime live temperature loading'
                : `${isDayNow ? 'Day' : 'Night'} live temperature ${roundedTemp}°C`
            }
          >
            {isDayNow ? (
              <Sun
                className="text-amber-300"
                style={{
                  width: `${iconSize}px`,
                  height: `${iconSize}px`,
                  filter: 'drop-shadow(0 0 6px rgba(251,191,36,0.85))',
                }}
                strokeWidth={2.2}
              />
            ) : (
              <Moon
                className="text-sky-200"
                style={{
                  width: `${iconSize}px`,
                  height: `${iconSize}px`,
                  filter: 'drop-shadow(0 0 6px rgba(125,211,252,0.75))',
                }}
                strokeWidth={2.2}
              />
            )}
            <span
              className="font-bengali-num mt-0.5 font-bold leading-none tabular-nums whitespace-nowrap"
              style={{
                fontSize: `${tempSize}px`,
                color: isDayNow ? '#fde68a' : '#e0f2fe',
                textShadow: '0 1px 6px rgba(0,0,0,0.95)',
              }}
            >
              {tempLabel}
            </span>
          </div>
        );
      })()}

      {/* Arabic (Hijri) Date + Current Prayer Running + Next Prayer Countdown inside upper-middle dial */}
      <div
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
        style={{ top: '34.5%', width: '64%' }}
      >
        <div
          ref={hijriDateRef}
          className="font-bengali font-medium leading-tight text-amber-200/95 whitespace-nowrap"
          style={{
            fontSize: `${Math.max(5.4, Math.round(scaledSize * 0.023 * 10) / 10)}px`,
            textShadow: '0 1px 6px rgba(0,0,0,0.92)',
          }}
        >
          ১৩ রজব ১৪৪৮ হিজরি
        </div>
        <div
          ref={currentPrayerRef}
          className="font-bengali-num font-semibold leading-tight tabular-nums text-amber-300/95 whitespace-nowrap"
          style={{
            fontSize: `${Math.max(4.9, Math.round(scaledSize * 0.0205 * 10) / 10)}px`,
            textShadow: '0 1px 6px rgba(0,0,0,0.9)',
          }}
        >
          এখন এশা চলছে: ০৬:৩০–০৫:১২
        </div>
        <div
          ref={nextPrayerRef}
          className="font-bengali-num font-bold leading-tight tabular-nums text-emerald-300 whitespace-nowrap"
          style={{
            fontSize: `${Math.max(4.5, Math.round(scaledSize * 0.0185 * 10) / 10)}px`,
            textShadow: '0 1px 6px rgba(0,0,0,0.9)',
          }}
        >
          পরবর্তী ফজর শুরু হতে ০০:০০ বাকি
        </div>
      </div>

      {/* Inner Digital Readout & Bengali Date */}
      {settings.showDigitalTime && (
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
          style={{ top: '69%', width: '64%' }}
        >
          <div
            ref={digitalTextRef}
            className="font-bengali-num font-bold tabular-nums tracking-tight text-zinc-100 whitespace-nowrap"
            style={{
              fontSize: `${Math.max(7.5, Math.round(scaledSize * 0.044))}px`,
              textShadow: '0 2px 10px rgba(0,0,0,0.8)',
            }}
          >
            {settings.useBengaliDigits ? 'সকাল ০৬:০০:০০' : '06:00:00 AM'}
          </div>
          <div
            ref={dateTextRef}
            className="font-bengali mt-0.5 text-zinc-300/85 whitespace-nowrap"
            style={{
              fontSize: `${Math.max(6.2, Math.round(scaledSize * 0.026))}px`,
              textShadow: '0 1px 6px rgba(0,0,0,0.85)',
            }}
          >
            সোমবার, ২১ ডিসেম্বর
          </div>
          <div
            ref={banglaDateTextRef}
            className="font-bengali text-amber-300/90 whitespace-nowrap"
            style={{
              fontSize: `${Math.max(6, Math.round(scaledSize * 0.024))}px`,
              textShadow: '0 1px 6px rgba(0,0,0,0.85)',
            }}
          >
            ৭ পৌষ ১৪৩৩
          </div>
        </div>
      )}
    </div>
  );
}
