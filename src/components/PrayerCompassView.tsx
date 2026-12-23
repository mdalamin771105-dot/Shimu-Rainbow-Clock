import { useMemo, useState } from 'react';
import { AlarmClockPlus, Compass, LocateFixed, Navigation } from 'lucide-react';
import { AlarmItem } from '../types';
import { DhakaTimeSnapshot, toBengaliDigits } from '../utils/bengaliTime';
import {
  BANGLADESH_CITIES,
  PrayerTimeEntry,
  computeDailyPrayerTimes,
} from '../utils/prayerTimes';

interface PrayerCompassViewProps {
  snapshot: DhakaTimeSnapshot;
  useBengaliDigits: boolean;
  onQuickAddPrayerAlarm: (alarm: Omit<AlarmItem, 'id'>) => void;
  heading: number;
  hasLiveSensor: boolean;
  sensorError: string | null;
  onRequestCompassPermission: () => Promise<void>;
  onManualHeadingChange: (deg: number) => void;
  cityId: string;
  customCoords: { lat: number; lon: number; label: string } | null;
  onSelectCity: (cityId: string) => void;
  onSetCustomCoords: (coords: { lat: number; lon: number; label: string } | null) => void;
}

const COMPASS_LABELS = [
  { deg: 0, bn: 'উত্তর', shortBn: 'উ', en: 'N', color: '#ef4444' },
  { deg: 90, bn: 'পূর্ব', shortBn: 'পূ', en: 'E', color: '#f59e0b' },
  { deg: 180, bn: 'দক্ষিণ', shortBn: 'দ', en: 'S', color: '#e4e4e7' },
  { deg: 270, bn: 'পশ্চিম', shortBn: 'প', en: 'W', color: '#38bdf8' },
] as const;

function getHeadingDirectionBn(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return 'উত্তর (North)';
  if (norm < 67.5) return 'উত্তর-পূর্ব (North-East)';
  if (norm < 112.5) return 'পূর্ব (East)';
  if (norm < 157.5) return 'দক্ষিণ-পূর্ব (South-East)';
  if (norm < 202.5) return 'দক্ষিণ (South)';
  if (norm < 247.5) return 'দক্ষিণ-পশ্চিম (South-West)';
  if (norm < 292.5) return 'পশ্চিম (West)';
  return 'উত্তর-পশ্চিম (North-West)';
}

export function PrayerCompassView({
  snapshot,
  useBengaliDigits,
  onQuickAddPrayerAlarm,
  heading,
  hasLiveSensor,
  sensorError,
  onRequestCompassPermission,
  onManualHeadingChange,
  cityId,
  customCoords,
  onSelectCity,
  onSetCustomCoords,
}: PrayerCompassViewProps) {
  const [locating, setLocating] = useState(false);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  const activeLocation = useMemo(() => {
    if (customCoords) return customCoords;
    const city = BANGLADESH_CITIES.find((c) => c.id === cityId) ?? BANGLADESH_CITIES[0];
    return { lat: city.lat, lon: city.lon, label: city.nameBn };
  }, [cityId, customCoords]);

  const schedule = useMemo(
    () => computeDailyPrayerTimes(snapshot, activeLocation.lat, activeLocation.lon, 6),
    [snapshot, activeLocation.lat, activeLocation.lon]
  );

  const requestCompassPermission = onRequestCompassPermission;

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSetCustomCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'আপনার বর্তমান অবস্থান (GPS)',
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const handleQuickAlarm = (entry: PrayerTimeEntry) => {
    onQuickAddPrayerAlarm({
      hour: entry.hour24,
      minute: entry.minute,
      label: `${entry.nameBn} (${entry.nameEn})`,
      enabled: true,
      soundId: 'dhaka_temple',
      repeatDays: [0, 1, 2, 3, 4, 5, 6],
    });
    setAddedFeedbackId(entry.id);
    window.setTimeout(() => setAddedFeedbackId(null), 1800);
  };

  const qiblaRelativeDeg = (schedule.qiblaBearingDeg - heading + 360) % 360;

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-12">
      {/* Left: Live Prayer Schedule */}
      <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#111115] p-6 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-bengali text-xl font-semibold text-zinc-100">
              নামাজের সময়সূচী (Live)
            </h2>
            <p className="font-bengali mt-1 text-xs text-zinc-400">
              {activeLocation.label} · ইসলামিক ফাউন্ডেশন / হানাফী পদ্ধতি · {snapshot.banglaDate.fullFormatted}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={customCoords ? 'gps' : cityId}
              onChange={(e) => {
                if (e.target.value !== 'gps') {
                  onSetCustomCoords(null);
                  onSelectCity(e.target.value);
                }
              }}
              aria-label="Select Bangladesh city"
              className="h-9 rounded-lg border border-white/10 bg-zinc-950 px-3 text-xs font-medium text-zinc-100 outline-none focus:border-rose-500"
            >
              {customCoords && <option value="gps">GPS Location</option>}
              {BANGLADESH_CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBn} ({c.nameEn})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locating}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              title="Use GPS location"
            >
              <LocateFixed className="h-3.5 w-3.5 text-rose-400" />
              {locating ? '...' : 'GPS'}
            </button>
          </div>
        </div>

        {/* Next Prayer Countdown Highlight */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-5 py-4">
          <div>
            <div className="font-bengali text-xs text-emerald-300/90">পরবর্তী নামাজ</div>
            <div className="font-bengali mt-0.5 text-xl font-semibold text-white">
              {schedule.nextPrayer.nameBn}{' '}
              <span className="text-sm font-normal text-zinc-300">
                ({schedule.nextPrayer.nameEn}) · {useBengaliDigits ? schedule.nextPrayer.formattedBn : schedule.nextPrayer.formattedEn}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="font-bengali text-[11px] text-zinc-400">বাকি সময়</div>
            <div className="font-bengali-num text-2xl font-bold tabular-nums text-emerald-400">
              {useBengaliDigits ? schedule.countdownTextBn : schedule.countdownTextEn}
            </div>
          </div>
        </div>

        {/* Daily Prayer Times Table */}
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl border border-white/8 bg-zinc-950/60">
          {schedule.times.map((entry) => {
            const isCurrent = entry.isPrayer && entry.id === schedule.currentPrayerId;
            const isNext = entry.isPrayer && entry.id === schedule.nextPrayer.id;
            const added = addedFeedbackId === entry.id;

            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-4 px-4 py-3.5 transition-colors ${
                  isNext ? 'bg-emerald-500/10' : isCurrent ? 'bg-white/[0.04]' : ''
                }`}
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="font-bengali text-base font-semibold text-zinc-100">
                    {entry.nameBn}
                  </span>
                  <span className="text-xs text-zinc-500">{entry.nameEn}</span>
                  {isCurrent && (
                    <span className="font-bengali text-[11px] font-medium text-amber-300">
                      · চলমান
                    </span>
                  )}
                  {isNext && (
                    <span className="font-bengali text-[11px] font-medium text-emerald-400">
                      · পরবর্তী
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-base font-bold tabular-nums text-zinc-100 ${
                      useBengaliDigits ? 'font-bengali-num' : 'font-display'
                    }`}
                  >
                    {useBengaliDigits ? entry.formattedBn : entry.formattedEn}
                  </span>

                  {entry.isPrayer && (
                    <button
                      type="button"
                      onClick={() => handleQuickAlarm(entry)}
                      className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        added
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                      }`}
                      title={`Set daily alarm for ${entry.nameEn}`}
                    >
                      <AlarmClockPlus className="h-3.5 w-3.5" />
                      {added ? 'যুক্ত হয়েছে' : 'অ্যালার্ম'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Right: Live East / West / North / South + Qibla Compass */}
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-white/10 bg-[#111115] p-6 lg:col-span-5">
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            <h2 className="font-bengali text-xl font-semibold text-zinc-100">
              পূর্ব-পশ্চিম দিক নির্দেশক
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {hasLiveSensor ? 'Live compass sensor active' : 'Interactive direction compass'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void requestCompassPermission()}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-zinc-100 hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            Live Sensor
          </button>
        </div>

        {/* High-Contrast Rotating Compass Rose */}
        <div className="relative flex h-[280px] w-[280px] items-center justify-center select-none">
          {/* Fixed top pointer arrow showing what direction device faces */}
          <div className="pointer-events-none absolute -top-1 left-1/2 z-20 -translate-x-1/2">
            <div className="h-0 w-0 border-r-[7px] border-b-[12px] border-l-[7px] border-r-transparent border-b-rose-500 border-l-transparent" />
          </div>

          <svg
            viewBox="0 0 300 300"
            className="h-full w-full transition-transform duration-150 ease-out"
            style={{ transform: `rotate(${-heading}deg)` }}
            aria-label="Live East West North South Compass"
          >
            {/* Outer Dial */}
            <circle
              cx="150"
              cy="150"
              r="138"
              fill="#0c0d13"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="2.5"
            />
            <circle
              cx="150"
              cy="150"
              r="116"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
            />

            {/* 72 degree ticks */}
            {Array.from({ length: 72 }, (_, i) => {
              const angle = (i * 5 * Math.PI) / 180 - Math.PI / 2;
              const isMajor = i % 18 === 0;
              const isMid = i % 9 === 0;
              const inner = isMajor ? 118 : isMid ? 124 : 129;
              const outer = 135;
              return (
                <line
                  key={i}
                  x1={150 + Math.cos(angle) * inner}
                  y1={150 + Math.sin(angle) * inner}
                  x2={150 + Math.cos(angle) * outer}
                  y2={150 + Math.sin(angle) * outer}
                  stroke={isMajor ? '#f4f4f6' : 'rgba(255,255,255,0.28)'}
                  strokeWidth={isMajor ? 2.6 : 1}
                />
              );
            })}

            {/* East-West & North-South crosshair lines */}
            <line x1="150" y1="42" x2="150" y2="258" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <line x1="42" y1="150" x2="258" y2="150" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

            {/* North-South needle */}
            <polygon points="150,58 140,150 160,150" fill="#ef4444" />
            <polygon points="150,242 140,150 160,150" fill="#3f3f46" />

            {/* East-West axis indicators */}
            <polygon points="242,150 150,143 150,157" fill="#f59e0b" opacity="0.6" />
            <polygon points="58,150 150,143 150,157" fill="#38bdf8" opacity="0.6" />

            {/* Cardinal Bengali + English labels */}
            {COMPASS_LABELS.map((c) => {
              const rad = (c.deg * Math.PI) / 180 - Math.PI / 2;
              const x = 150 + Math.cos(rad) * 96;
              const y = 150 + Math.sin(rad) * 96;
              return (
                <g key={c.en} transform={`rotate(${heading} ${x} ${y})`}>
                  <text
                    x={x}
                    y={y - 6}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={c.color}
                    fontSize="16"
                    fontWeight="700"
                    className="font-bengali"
                  >
                    {c.bn}
                  </text>
                  <text
                    x={x}
                    y={y + 11}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="rgba(244,244,246,0.55)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {c.en}
                  </text>
                </g>
              );
            })}

            {/* Qibla Bearing Marker */}
            <g transform={`rotate(${schedule.qiblaBearingDeg} 150 150)`}>
              <line x1="150" y1="24" x2="150" y2="62" stroke="#10b981" strokeWidth="2.5" strokeDasharray="3 3" />
              <circle cx="150" cy="22" r="7" fill="#10b981" />
            </g>

            {/* Center cap */}
            <circle cx="150" cy="150" r="9" fill="#f4f4f6" />
            <circle cx="150" cy="150" r="4" fill="#09090b" />
          </svg>
        </div>

        {/* Live Heading & Qibla Readouts */}
        <div className="grid w-full grid-cols-2 gap-3 text-center">
          <div className="rounded-xl border border-white/8 bg-zinc-950/70 p-3">
            <div className="font-bengali text-[11px] text-zinc-400">বর্তমান দিক</div>
            <div className="font-bengali mt-1 text-sm font-semibold text-zinc-100">
              {getHeadingDirectionBn(heading)}
            </div>
            <div className="font-bengali text-xs tabular-nums text-amber-300">
              {toBengaliDigits(Math.round(((heading % 360) + 360) % 360))}°
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 p-3">
            <div className="font-bengali flex items-center justify-center gap-1 text-[11px] text-emerald-300">
              <Navigation className="h-3 w-3" />
              কিবলার দিক
            </div>
            <div className="font-bengali mt-1 text-sm font-semibold text-emerald-300">
              পশ্চিম-উত্তর-পশ্চিম
            </div>
            <div className="font-bengali text-xs tabular-nums text-emerald-400">
              {toBengaliDigits(schedule.qiblaBearingDeg.toFixed(1))}° (ঘোরান {toBengaliDigits(Math.round(qiblaRelativeDeg))}°)
            </div>
          </div>
        </div>

        {/* Manual Rotation Control (for desktops without magnetometer) */}
        <div className="w-full pt-1">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bengali">ম্যানুয়াল দিক ঘোরান</span>
            <span className="font-bengali tabular-nums text-zinc-200">
              {toBengaliDigits(Math.round(((heading % 360) + 360) % 360))}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(((heading % 360) + 360) % 360)}
            onChange={(e) => {
              onManualHeadingChange(Number(e.target.value));
            }}
            className="shimu-slider mt-2"
            aria-label="Manual compass heading"
          />
          {sensorError && <p className="mt-2 text-[11px] text-amber-300/90">{sensorError}</p>}
        </div>
      </section>
    </div>
  );
}
