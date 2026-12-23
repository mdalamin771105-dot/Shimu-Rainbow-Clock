import { useRef, useState } from 'react';
import { ChevronRight, Download, Lock, Maximize2, Smartphone, Unlock, X } from 'lucide-react';
import { ClockSettings, WallpaperLayout, WallpaperTarget } from '../types';
import { DhakaTimeSnapshot, pad2, toBengaliDigits } from '../utils/bengaliTime';
import { WALLPAPER_BACKDROPS, exportWallpaperPng } from '../utils/wallpaperExport';
import { LiveWeatherData } from '../utils/liveWeather';
import { DailyPrayerSchedule } from '../utils/prayerTimes';
import { AnalogClock } from './AnalogClock';
import { SandWatch4D } from './SandWatch4D';

interface WallpaperViewProps {
  settings: ClockSettings;
  snapshot: DhakaTimeSnapshot;
  onUpdateSettings: (next: Partial<ClockSettings>) => void;
  compassHeading?: number;
  prayerSchedule?: DailyPrayerSchedule;
  weather?: LiveWeatherData | null;
}

export function WallpaperView({
  settings,
  snapshot,
  onUpdateSettings,
  compassHeading,
  prayerSchedule,
  weather,
}: WallpaperViewProps) {
  const [selectedId, setSelectedId] = useState(WALLPAPER_BACKDROPS[0].id);
  const [isLocked, setIsLocked] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [slideProgress, setSlideProgress] = useState(0); // 0..100
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const selected = WALLPAPER_BACKDROPS.find((b) => b.id === selectedId) ?? WALLPAPER_BACKDROPS[0];

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportWallpaperPng(settings, selected);
    } finally {
      setExporting(false);
    }
  };

  const handleUnlock = () => {
    setSlideProgress(100);
    window.setTimeout(() => {
      setIsLocked(false);
      setSlideProgress(0);
    }, 180);
  };

  const handleLock = () => {
    setIsLocked(true);
    setSlideProgress(0);
  };

  const handleSliderDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSliderMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left - 20) / (rect.width - 40)) * 100));
    setSlideProgress(pct);
    if (pct >= 84) {
      draggingRef.current = false;
      handleUnlock();
    }
  };

  const handleSliderUp = () => {
    draggingRef.current = false;
    if (slideProgress < 84) setSlideProgress(0);
  };

  const layoutOptions: { id: WallpaperLayout; label: string }[] = [
    { id: 'both', label: 'Clock + Sand Watch' },
    { id: 'clock', label: 'Clock Only' },
    { id: 'sandwatch', label: 'Sand Watch Only' },
  ];

  const targetOptions: { id: WallpaperTarget; label: string }[] = [
    { id: 'both', label: 'Home & Lock' },
    { id: 'lock', label: 'Lock Screen' },
    { id: 'home', label: 'Home Screen' },
  ];

  const renderLiveFace = (isFullscreen: boolean) => {
    const mode = settings.wallpaperLayout;
    if (mode === 'clock') {
      return (
        <AnalogClock
          settings={settings}
          sizePx={isFullscreen ? 340 : 214}
          compassHeading={compassHeading}
          prayerSchedule={prayerSchedule}
          weather={weather}
        />
      );
    }
    if (mode === 'sandwatch') {
      return (
        <SandWatch4D
          settings={settings}
          widthPx={isFullscreen ? 270 : 196}
          heightPx={isFullscreen ? 360 : 265}
          showControls={isFullscreen}
        />
      );
    }
    return (
      <div className="flex flex-col items-center gap-3">
        <AnalogClock
          settings={settings}
          sizePx={isFullscreen ? 260 : 162}
          compassHeading={compassHeading}
          prayerSchedule={prayerSchedule}
          weather={weather}
        />
        <SandWatch4D
          settings={settings}
          widthPx={isFullscreen ? 150 : 108}
          heightPx={isFullscreen ? 200 : 142}
          compact
          showControls={false}
        />
      </div>
    );
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-12">
      {/* Left: Interactive Lock / Unlock Live Wallpaper Phone Preview */}
      <div className="flex flex-col items-center gap-3 lg:col-span-5">
        <div className="relative h-[620px] w-[304px] overflow-hidden rounded-[44px] border-[8px] border-zinc-800 bg-black shadow-2xl">
          {/* Live wallpaper background */}
          {selected.type === 'image' && selected.imageSrc ? (
            <>
              <img
                src={selected.imageSrc}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-transform duration-500 ${
                  isLocked ? 'scale-105 brightness-75' : 'scale-100 brightness-95'
                }`}
              />
              <div
                className={`absolute inset-0 transition-opacity duration-500 ${
                  isLocked
                    ? 'bg-gradient-to-b from-black/65 via-black/45 to-black/80'
                    : 'bg-gradient-to-b from-black/40 via-black/25 to-black/65'
                }`}
              />
            </>
          ) : (
            <div
              className="h-full w-full transition-all duration-500"
              style={{
                background: selected.cssBackground,
                filter: isLocked ? 'brightness(0.85)' : 'brightness(1)',
              }}
            />
          )}

          {/* Status Bar */}
          <div className="absolute top-3 right-6 left-6 z-20 flex items-center justify-between text-[12px] font-semibold text-white/90">
            <span className="font-bengali-num font-bold tabular-nums">
              {toBengaliDigits(pad2(snapshot.hours12))}:{toBengaliDigits(pad2(snapshot.minutes))}
            </span>
            <div className="h-3.5 w-16 rounded-full bg-black/85" />
            <span className="flex items-center gap-1">
              {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3 text-emerald-400" />}
            </span>
          </div>

          {/* Live Clock & 4D Sand Watch Layer */}
          <div
            className={`absolute inset-x-0 z-10 flex flex-col items-center px-3 transition-all duration-500 ease-out ${
              isLocked ? 'top-[13%] scale-100' : 'top-[10%] scale-95'
            }`}
          >
            {renderLiveFace(false)}
            <div className="font-bengali mt-3 text-center text-xs font-medium text-white/90 drop-shadow">
              {snapshot.dateFormattedBn}
            </div>
            <div className="font-bengali mt-0.5 text-center text-[11px] font-medium text-amber-300/95 drop-shadow">
              {snapshot.banglaDate.fullFormatted}
            </div>
          </div>

          {/* LOCKED STATE: Slide / Tap to Unlock */}
          <div
            className={`absolute right-4 bottom-6 left-4 z-20 flex flex-col items-center gap-3 transition-all duration-400 ${
              isLocked ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-8 opacity-0'
            }`}
          >
            <div className="w-full rounded-2xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-left backdrop-blur-md">
              <div className="font-bengali rainbow-text-animated text-xs font-bold">
                এখনই শুরু করো! Shimu
              </div>
              <div className="mt-0.5 text-[10px] text-zinc-300/85">
                Live lock wallpaper active · Asia/Dhaka
              </div>
            </div>

            <div
              ref={trackRef}
              onPointerDown={handleSliderDown}
              onPointerMove={handleSliderMove}
              onPointerUp={handleSliderUp}
              className="relative flex h-11 w-full touch-none items-center rounded-full border border-white/20 bg-black/50 px-1 backdrop-blur-md cursor-grab active:cursor-grabbing"
            >
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 shadow transition-transform"
                style={{
                  transform: `translateX(${(slideProgress / 100) * 212}px)`,
                }}
              >
                <ChevronRight className="h-4 w-4" />
              </div>
              <span
                className="pointer-events-none absolute inset-x-0 text-center text-[11px] font-medium text-white/80 transition-opacity"
                style={{ opacity: Math.max(0, 1 - slideProgress / 65) }}
              >
                Slide to unlock
              </span>
            </div>
          </div>

          {/* UNLOCKED STATE: Home Screen App Grid + Dock */}
          <div
            className={`absolute right-4 bottom-5 left-4 z-20 flex flex-col gap-3 transition-all duration-500 ${
              isLocked ? 'pointer-events-none translate-y-8 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
            <div className="grid grid-cols-4 gap-2.5 px-1">
              {['Clock', 'Alarms', 'Notes', 'Files'].map((name) => (
                <div key={name} className="flex flex-col items-center gap-1">
                  <div className="h-9 w-9 rounded-xl border border-white/15 bg-white/12 backdrop-blur-sm" />
                  <span className="text-[9px] text-white/80">{name}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-3 rounded-2xl border border-white/15 bg-white/10 p-2.5 backdrop-blur-md">
              {['Phone', 'Chat', 'Camera', 'Web'].map((name) => (
                <div key={name} className="flex flex-col items-center gap-1">
                  <div className="h-9 w-9 rounded-xl bg-white/18" />
                  <span className="text-[9px] text-white/75">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Instant Lock / Unlock test buttons right below phone */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLock}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              isLocked
                ? 'bg-rose-500 text-white'
                : 'border border-white/10 bg-[#111115] text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Lock Screen
          </button>
          <button
            type="button"
            onClick={handleUnlock}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              !isLocked
                ? 'bg-emerald-600 text-white'
                : 'border border-white/10 bg-[#111115] text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            Unlock Home
          </button>
        </div>
      </div>

      {/* Right: Wallpaper controls */}
      <div className="flex flex-col gap-6 lg:col-span-7">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
            Lock &amp; Unlock Live Wallpaper Studio
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Preview both the locked screen and unlocked home screen with the live Shimu Rainbow Clock
            and 1-minute 4D Sand Watch. Slide the bar on the phone preview to test unlocking.
          </p>
        </div>

        {/* Wallpaper Layout Selector */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">Live Wallpaper Content</span>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#111115] p-1 w-fit">
            {layoutOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ wallpaperLayout: opt.id })}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.wallpaperLayout === opt.id
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Android Apply Target Selector */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">
            Android Apply Target (Saved to Kotlin Project)
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#111115] p-1 w-fit">
            {targetOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ wallpaperTarget: opt.id })}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.wallpaperTarget === opt.id
                    ? 'bg-rose-500 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Backdrop selection */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {WALLPAPER_BACKDROPS.map((bg) => {
            const active = bg.id === selected.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => setSelectedId(bg.id)}
                className={`flex items-center gap-4 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-rose-500/70 bg-rose-500/10'
                    : 'border-white/10 bg-[#111115] hover:border-white/20'
                }`}
              >
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-white/10">
                  {bg.type === 'image' && bg.imageSrc ? (
                    <img
                      src={bg.imageSrc}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full" style={{ background: bg.cssBackground }} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-100">{bg.name}</div>
                  <div className="mt-0.5 text-xs text-zinc-400">{bg.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-600 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Rendering PNG...' : 'Download 1080×1920 Wallpaper'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLocked(true);
              setFullscreen(true);
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#111115] px-5 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
            Fullscreen Lock / Unlock
          </button>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-white/8 bg-[#111115]/60 p-4 text-xs leading-relaxed text-zinc-400">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
          <span>
            The exported native Android project includes lock/unlock awareness via{' '}
            <strong className="font-medium text-zinc-200">ACTION_SCREEN_OFF</strong>,{' '}
            <strong className="font-medium text-zinc-200">ACTION_SCREEN_ON</strong>, and{' '}
            <strong className="font-medium text-zinc-200">ACTION_USER_PRESENT</strong> inside{' '}
            <strong className="font-medium text-zinc-200">ShimuClockWallpaperService</strong>, plus
            static lock-screen bitmap application using{' '}
            <strong className="font-medium text-zinc-200">WallpaperManager.FLAG_LOCK</strong> on
            Android 7.0+ devices.
          </span>
        </div>
      </div>

      {/* Fullscreen Interactive Lock/Unlock Mode */}
      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-between p-6"
          style={{ background: selected.cssBackground }}
        >
          {selected.type === 'image' && selected.imageSrc && (
            <>
              <img
                src={selected.imageSrc}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 ${
                  isLocked ? 'scale-105 brightness-75' : 'scale-100'
                }`}
              />
              <div
                className={`pointer-events-none absolute inset-0 ${
                  isLocked ? 'bg-black/60' : 'bg-black/40'
                }`}
              />
            </>
          )}

          <div className="relative z-10 flex w-full max-w-md items-center justify-between">
            <div className="flex flex-col">
              <span className="font-bengali-num text-lg font-bold tabular-nums text-white">
                {snapshot.periodBn} {snapshot.timeFormattedBn}
              </span>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3 text-emerald-400" />}
                {isLocked ? 'Locked Live Wallpaper' : 'Unlocked Home Screen'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md hover:bg-black/80 cursor-pointer"
              aria-label="Exit fullscreen live wallpaper"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative z-10 flex flex-col items-center">
            {renderLiveFace(true)}
            <div className="font-bengali mt-4 text-base font-medium text-white/90">
              {snapshot.dateFormattedBn}
            </div>
            <div className="font-bengali mt-1 text-sm font-medium text-amber-300/95">
              {snapshot.banglaDate.fullFormatted}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 pb-4">
            {isLocked ? (
              <button
                type="button"
                onClick={handleUnlock}
                className="flex h-12 items-center gap-2 rounded-full border border-white/25 bg-white/15 px-7 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/25 cursor-pointer"
              >
                <Unlock className="h-4 w-4" />
                Unlock Screen
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLock}
                className="flex h-12 items-center gap-2 rounded-full border border-white/20 bg-black/55 px-7 text-sm font-semibold text-white backdrop-blur-md hover:bg-black/75 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                Lock Screen
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
