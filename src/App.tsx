import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  BellRing,
  Clock,
  Code2,
  Compass,
  Download,
  Image as ImageIcon,
  Layers,
  Plus,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  AlarmItem,
  BengaliNumeralFont,
  ClockSettings,
  DEFAULT_CLOCK_SETTINGS,
  DEFAULT_FLOATING_STATE,
  FloatingClockState,
} from './types';
import { alarmAudio } from './utils/alarmAudio';
import { downloadAndroidProjectZip } from './utils/androidProjectGenerator';
import {
  DHAKA_TIMEZONE,
  formatAlarmTime,
  getDhakaTime,
  getNextAlarmCountdown,
  toBengaliDigits,
} from './utils/bengaliTime';
import { speakBengaliTime } from './utils/bengaliSpeech';
import { useLiveWeather } from './utils/liveWeather';
import { BANGLADESH_CITIES, computeDailyPrayerTimes } from './utils/prayerTimes';
import { usePWAInstall } from './utils/usePWAInstall';
import { AlarmsView } from './components/AlarmsView';
import { AnalogClock } from './components/AnalogClock';
import { AndroidProjectView } from './components/AndroidProjectView';
import { CustomizeView } from './components/CustomizeView';
import { FloatingClockOverlay } from './components/FloatingClockOverlay';
import { PrayerCompassView } from './components/PrayerCompassView';
import { SandWatch4D } from './components/SandWatch4D';
import { WallpaperView } from './components/WallpaperView';

const STORAGE_SETTINGS_KEY = 'shimu_rainbow_clock_settings_v1';
const STORAGE_ALARMS_KEY = 'shimu_rainbow_clock_alarms_v1';
const STORAGE_FLOATING_KEY = 'shimu_rainbow_clock_floating_v1';

const INITIAL_ALARMS: AlarmItem[] = [
  {
    id: 'default-morning',
    hour: 6,
    minute: 30,
    label: 'Morning Start',
    enabled: false,
    soundId: 'crystal_chime',
    repeatDays: [0, 1, 2, 3, 4, 5, 6],
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as T) };
  } catch {
    return fallback;
  }
}

function loadAlarms(): AlarmItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_ALARMS_KEY);
    if (!raw) return INITIAL_ALARMS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_ALARMS;
  } catch {
    return INITIAL_ALARMS;
  }
}

function formatHourBn(h24: number): string {
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const period =
    h24 >= 4 && h24 <= 5
      ? 'ভোর'
      : h24 >= 6 && h24 <= 11
      ? 'সকাল'
      : h24 >= 12 && h24 <= 14
      ? 'দুপুর'
      : h24 >= 15 && h24 <= 17
      ? 'বিকাল'
      : h24 >= 18 && h24 <= 19
      ? 'সন্ধ্যা'
      : 'রাত';
  return `${period} ${toBengaliDigits(String(h12).padStart(2, '0'))}:০০`;
}

function isHourInVoiceWindow(hour24: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return true;
  if (startHour < endHour) return hour24 >= startHour && hour24 <= endHour;
  return hour24 >= startHour || hour24 <= endHour;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Clock }[] = [
  { id: 'clock', label: 'Clock', shortLabel: 'Clock', icon: Clock },
  { id: 'prayer', label: 'Prayer', shortLabel: 'Prayer', icon: Compass },
  { id: 'alarms', label: 'Alarms', shortLabel: 'Alarms', icon: AlarmClock },
  { id: 'wallpaper', label: 'Wallpaper', shortLabel: 'Wall', icon: ImageIcon },
  { id: 'customize', label: 'Customize', shortLabel: 'Style', icon: SlidersHorizontal },
  { id: 'android', label: 'Android Project', shortLabel: 'Android', icon: Code2 },
];

const BENGALI_NUM_FONT_MAP: Record<BengaliNumeralFont, string> = {
  baloo: "'Baloo Da 2', 'Hind Siliguri', system-ui, sans-serif",
  serif: "'Noto Serif Bengali', 'Hind Siliguri', serif",
  anek: "'Anek Bangla', 'Hind Siliguri', system-ui, sans-serif",
  tiro: "'Tiro Bangla', 'Hind Siliguri', serif",
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('clock');
  const [settings, setSettings] = useState<ClockSettings>(() =>
    loadJson<ClockSettings>(STORAGE_SETTINGS_KEY, DEFAULT_CLOCK_SETTINGS)
  );
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [floating, setFloating] = useState<FloatingClockState>(() =>
    loadJson<FloatingClockState>(STORAGE_FLOATING_KEY, DEFAULT_FLOATING_STATE)
  );
  const [snapshot, setSnapshot] = useState(() => getDhakaTime());
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [spokenPreview, setSpokenPreview] = useState<string | null>(null);
  const [showVoiceCustomize, setShowVoiceCustomize] = useState(false);
  const [customVoiceHour12, setCustomVoiceHour12] = useState(7);
  const [customVoiceMinute, setCustomVoiceMinute] = useState(0);
  const [customVoiceAmPm, setCustomVoiceAmPm] = useState<'AM' | 'PM'>('AM');
  const [cityId, setCityId] = useState<string>(BANGLADESH_CITIES[0].id);
  const [customCoords, setCustomCoords] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [compassHeading, setCompassHeading] = useState<number>(0);
  const [hasLiveSensor, setHasLiveSensor] = useState<boolean>(false);
  const [sensorError, setSensorError] = useState<string | null>(null);
  const lastTriggeredKeyRef = useRef<string>('');
  const lastSpokenKeyRef = useRef<string>('');
  const spokenTimerRef = useRef<number | null>(null);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const activeLocation = useMemo(() => {
    if (customCoords) return customCoords;
    const city = BANGLADESH_CITIES.find((c) => c.id === cityId) ?? BANGLADESH_CITIES[0];
    return { lat: city.lat, lon: city.lon, label: city.nameBn };
  }, [cityId, customCoords]);

  const prayerSchedule = useMemo(
    () => computeDailyPrayerTimes(snapshot, activeLocation.lat, activeLocation.lon, 6),
    [snapshot, activeLocation.lat, activeLocation.lon]
  );

  const liveWeather = useLiveWeather(activeLocation.lat, activeLocation.lon);

  // Live DeviceOrientation magnetometer listener shared across main clock, floating overlay, wallpaper & compass tab
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        setHasLiveSensor(true);
        setCompassHeading(webkitHeading);
        return;
      }
      if (e.alpha != null && !Number.isNaN(e.alpha)) {
        setHasLiveSensor(true);
        setCompassHeading((360 - e.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const requestCompassPermission = async () => {
    setSensorError(null);
    const reqPerm = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
      .requestPermission;
    if (typeof reqPerm === 'function') {
      try {
        const res = await reqPerm();
        if (res !== 'granted') {
          setSensorError('Compass permission denied. Use the slider to rotate manually.');
        }
      } catch {
        setSensorError('Unable to enable compass sensor on this browser.');
      }
    } else if (!hasLiveSensor) {
      setSensorError('No magnetometer detected on this device. Use the slider to rotate manually.');
    }
  };

  // Persist user settings automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ALARMS_KEY, JSON.stringify(alarms));
    } catch {
      // ignore storage quota errors
    }
  }, [alarms]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FLOATING_KEY, JSON.stringify(floating));
    } catch {
      // ignore storage quota errors
    }
  }, [floating]);

  // 1-second Dhaka time snapshot updater for digital metadata & alarm triggering
  useEffect(() => {
    const checkTick = () => {
      const nowSnap = getDhakaTime();
      setSnapshot(nowSnap);

      if (nowSnap.seconds === 0) {
        const triggerKey = `${nowSnap.year}-${nowSnap.monthIndex}-${nowSnap.day}-${nowSnap.hours24}:${nowSnap.minutes}`;
        const customTimes = Array.isArray(settings.voiceCustomTimes) ? settings.voiceCustomTimes : [];
        const matchesCustomTime = customTimes.some(
          (ct) => ct.hour === nowSnap.hours24 && ct.minute === nowSnap.minutes
        );
        const totalMinOfDay = nowSnap.hours24 * 60 + nowSnap.minutes;
        const matchesInterval =
          settings.voiceIntervalMinutes > 0 &&
          isHourInVoiceWindow(nowSnap.hours24, settings.voiceStartHour, settings.voiceEndHour) &&
          totalMinOfDay % settings.voiceIntervalMinutes === 0;

        if ((matchesCustomTime || matchesInterval) && triggerKey !== lastSpokenKeyRef.current) {
          lastSpokenKeyRef.current = triggerKey;
          const { phrase, usedVoice } = speakBengaliTime(nowSnap, {
            includeDate: settings.voiceIncludeDate,
          });
          if (!usedVoice) alarmAudio.preview('crystal_chime');
          setSpokenPreview(phrase);
          if (spokenTimerRef.current !== null) window.clearTimeout(spokenTimerRef.current);
          spokenTimerRef.current = window.setTimeout(() => setSpokenPreview(null), 6500);
        }

        if (triggerKey !== lastTriggeredKeyRef.current) {
          for (const alarm of alarms) {
            if (!alarm.enabled) continue;
            const dayMatches =
              alarm.repeatDays.length === 0 || alarm.repeatDays.includes(nowSnap.weekdayIndex);
            if (dayMatches && alarm.hour === nowSnap.hours24 && alarm.minute === nowSnap.minutes) {
              lastTriggeredKeyRef.current = triggerKey;
              setRingingAlarm(alarm);
              alarmAudio.startLoop(alarm.soundId);

              if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                new Notification('এখনই শুরু করো! Shimu', {
                  body: alarm.label,
                  icon: '/icon.svg',
                });
              }

              if (alarm.repeatDays.length === 0) {
                setAlarms((prev) =>
                  prev.map((a) => (a.id === alarm.id ? { ...a, enabled: false } : a))
                );
              }
              break;
            }
          }
        }
      }
    };

    checkTick();
    const interval = window.setInterval(checkTick, 1000);
    return () => window.clearInterval(interval);
  }, [
    alarms,
    settings.voiceIntervalMinutes,
    settings.voiceStartHour,
    settings.voiceEndHour,
    settings.voiceIncludeDate,
    settings.voiceCustomTimes,
  ]);

  useEffect(() => {
    return () => {
      if (spokenTimerRef.current !== null) window.clearTimeout(spokenTimerRef.current);
    };
  }, []);

  const handleSpeakNow = () => {
    const { phrase, usedVoice } = speakBengaliTime(snapshot, {
      includeDate: settings.voiceIncludeDate,
    });
    if (!usedVoice) {
      alarmAudio.preview('crystal_chime');
    }
    setSpokenPreview(phrase);
    if (spokenTimerRef.current !== null) window.clearTimeout(spokenTimerRef.current);
    spokenTimerRef.current = window.setTimeout(() => setSpokenPreview(null), 6500);
  };

  const handleAddCustomVoiceTime = () => {
    const hour24 =
      customVoiceAmPm === 'AM'
        ? customVoiceHour12 === 12
          ? 0
          : customVoiceHour12
        : customVoiceHour12 === 12
        ? 12
        : customVoiceHour12 + 12;
    const existing = Array.isArray(settings.voiceCustomTimes) ? settings.voiceCustomTimes : [];
    if (existing.some((ct) => ct.hour === hour24 && ct.minute === customVoiceMinute)) return;
    const next = [
      ...existing,
      { id: `vt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, hour: hour24, minute: customVoiceMinute },
    ].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
    updateSettings({ voiceCustomTimes: next });
  };

  const handleRemoveCustomVoiceTime = (id: string) => {
    const existing = Array.isArray(settings.voiceCustomTimes) ? settings.voiceCustomTimes : [];
    updateSettings({ voiceCustomTimes: existing.filter((ct) => ct.id !== id) });
  };

  const updateSettings = (next: Partial<ClockSettings>) => {
    setSettings((prev) => ({ ...prev, ...next }));
  };

  const resetSettings = () => {
    setSettings(DEFAULT_CLOCK_SETTINGS);
  };

  const updateFloating = (next: Partial<FloatingClockState>) => {
    setFloating((prev) => ({ ...prev, ...next }));
  };

  const handleRequestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  };

  const handleAddAlarm = (alarm: Omit<AlarmItem, 'id'>) => {
    const newAlarm: AlarmItem = {
      ...alarm,
      id: `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setAlarms((prev) => [...prev, newAlarm].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)));
  };

  const handleToggleAlarm = (id: string) => {
    setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const handleDeleteAlarm = (id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
  };

  const handleTestRing = (alarm: AlarmItem) => {
    setRingingAlarm(alarm);
    alarmAudio.startLoop(alarm.soundId);
  };

  const handleStopAlarm = () => {
    alarmAudio.stop();
    setRingingAlarm(null);
  };

  const handleSnoozeAlarm = () => {
    if (!ringingAlarm) return;
    alarmAudio.stop();
    const totalMin = snapshot.hours24 * 60 + snapshot.minutes + 5;
    const snoozeHour = Math.floor(totalMin / 60) % 24;
    const snoozeMin = totalMin % 60;
    handleAddAlarm({
      hour: snoozeHour,
      minute: snoozeMin,
      label: `${ringingAlarm.label} (Snoozed)`,
      enabled: true,
      soundId: ringingAlarm.soundId,
      repeatDays: [],
    });
    setRingingAlarm(null);
  };

  const handleHeaderDownload = async () => {
    setDownloadingZip(true);
    try {
      await downloadAndroidProjectZip(settings, alarms);
    } finally {
      setDownloadingZip(false);
    }
  };

  const nextActiveAlarm = alarms.find((a) => a.enabled) ?? null;

  return (
    <div
      className="min-h-screen bg-[#09090b] text-[#f4f4f6] flex flex-col"
      style={
        {
          '--font-bengali-num': BENGALI_NUM_FONT_MAP[settings.bengaliNumFont ?? 'baloo'],
        } as React.CSSProperties
      }
    >
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#09090b]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('clock')}
            className="font-display text-base font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Shimu Rainbow Clock
          </button>

          {/* Zone 2: Desktop concise nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 -bottom-[19px] left-0 h-[2px] bg-rose-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void handleHeaderDownload()}
              disabled={downloadingZip}
              className="flex items-center gap-2 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingZip ? 'Exporting...' : 'Download Project'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-4 pb-24 sm:px-6 md:pt-6 md:pb-14">
        {/* Top Screen Live Bengali Clock Readout (Strict 12-Hour) */}
        <div className="mx-auto mb-5 flex max-w-6xl flex-wrap items-baseline justify-center gap-x-3 gap-y-1 border-b border-white/8 pb-3 text-center">
          <span className="font-bengali-num text-xl font-bold tabular-nums tracking-tight text-zinc-100 sm:text-2xl">
            {snapshot.periodBn} {snapshot.timeFormattedBn}
          </span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className="font-bengali text-sm font-medium text-amber-300/90">
            {snapshot.banglaDate.fullFormatted}
          </span>
        </div>

        {activeTab === 'clock' && (
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Focal Anchor: Analog Clock + 1-Minute 4D Sand Watch */}
            <div className="flex flex-col items-center justify-center lg:col-span-7">
              <div className="mb-5 flex items-center gap-1 rounded-xl border border-white/10 bg-[#111115] p-1">
                {([
                  { id: 'both', label: 'Clock + 4D Sand Watch' },
                  { id: 'clock', label: 'Analog Clock' },
                  { id: 'sandwatch', label: '4D Sand Watch' },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateSettings({ displayMode: mode.id })}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      settings.displayMode === mode.id
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {settings.displayMode === 'clock' && (
                <AnalogClock
                  settings={settings}
                  sizePx={430}
                  className="mx-auto my-5"
                  compassHeading={compassHeading}
                  prayerSchedule={prayerSchedule}
                  weather={liveWeather}
                />
              )}

              {settings.displayMode === 'sandwatch' && (
                <SandWatch4D settings={settings} widthPx={310} heightPx={420} className="mx-auto" />
              )}

              {settings.displayMode === 'both' && (
                <div className="my-5 flex flex-col items-center justify-center gap-8 sm:flex-row sm:items-center sm:gap-10">
                  <AnalogClock
                    settings={settings}
                    sizePx={326}
                    compassHeading={compassHeading}
                    prayerSchedule={prayerSchedule}
                    weather={liveWeather}
                  />
                  <SandWatch4D settings={settings} widthPx={208} heightPx={292} />
                </div>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 text-xs text-zinc-400">
                <span>Bangladesh Local Time</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-code tabular-nums text-zinc-300">{DHAKA_TIMEZONE}</span>
                <span aria-hidden="true">·</span>
                <span className="font-bengali-num tabular-nums text-rose-400">
                  {settings.useBengaliDigits
                    ? `${snapshot.countdownFormattedBn} বাকি`
                    : `${Math.ceil(snapshot.remainingSeconds)}s left`}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => void requestCompassPermission()}
                  className="font-bengali inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-amber-300 hover:bg-white/10 cursor-pointer"
                >
                  <Compass className="h-3 w-3" />
                  {hasLiveSensor
                    ? `সেন্সর ${toBengaliDigits(Math.round(((compassHeading % 360) + 360) % 360))}°`
                    : 'লাইভ সেন্সর চালু'}
                </button>
              </div>
            </div>

            {/* Right Companion Info & Instant Controls */}
            <div className="flex flex-col divide-y divide-white/8 lg:col-span-5">
              {/* Live Time & Bengali Date */}
              <div className="pb-6">
                <p className="text-xs font-medium text-zinc-500">Current Dhaka Time</p>
                <div
                  className={`mt-1.5 text-4xl font-bold tracking-tight tabular-nums text-zinc-100 sm:text-5xl ${
                    settings.useBengaliDigits ? 'font-bengali-num' : 'font-display'
                  }`}
                >
                  {settings.useBengaliDigits ? snapshot.timeFormattedBn : snapshot.timeFormattedEn}
                </div>
                <p className="font-bengali mt-1.5 text-base text-zinc-400">
                  {snapshot.periodBn} · {snapshot.dateFormattedBn}
                </p>
                <p className="font-bengali mt-1 text-sm font-medium text-amber-300/90">
                  {snapshot.banglaDate.fullFormatted}
                </p>
              </div>

              {/* Countdown Bar synced to red ring */}
              <div className="py-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Minute countdown ring</span>
                  <span className="font-bengali font-medium tabular-nums text-rose-400">
                    {settings.useBengaliDigits
                      ? `${toBengaliDigits(Math.max(0, Math.ceil(snapshot.remainingSeconds)))} / ৬০ সে.`
                      : `${Math.max(0, Math.ceil(snapshot.remainingSeconds))} / 60s`}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                  <div
                    className="h-full rounded-full transition-[width] duration-150 ease-linear"
                    style={{
                      width: `${Math.max(0, Math.min(100, (snapshot.remainingSeconds / 60) * 100))}%`,
                      backgroundColor: settings.progressRingColor,
                    }}
                  />
                </div>
              </div>

              {/* Rainbow Text Quick Controls */}
              <div className="flex flex-col gap-3.5 py-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-zinc-200">Rainbow Motto Controls</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('customize')}
                      className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Photo & Style →
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.rainbowAnimation}
                      onClick={() => updateSettings({ rainbowAnimation: !settings.rainbowAnimation })}
                      className={`relative flex h-6 w-11 items-center rounded-full transition-colors ${
                        settings.rainbowAnimation ? 'bg-rose-500' : 'bg-zinc-700'
                      }`}
                      aria-label="Toggle rainbow text animation"
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          settings.rainbowAnimation ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={settings.mottoText}
                  maxLength={48}
                  onChange={(e) => updateSettings({ mottoText: e.target.value })}
                  placeholder="এখনই শুরু করো! Shimu"
                  className="font-bengali h-9 w-full rounded-lg border border-white/10 bg-[#111115] px-3 text-xs text-zinc-100 outline-none focus:border-rose-500"
                  aria-label="Edit clock motto text"
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'red_ring', label: 'রিংয়ের সাথে' },
                    { id: 'clockwise', label: 'কাঁটার দিকে' },
                    { id: 'static', label: 'স্থির' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ mottoOrbitMode: opt.id })}
                      className={`font-bengali rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        (settings.mottoOrbitMode ?? 'red_ring') === opt.id
                          ? 'border-rose-500 bg-rose-500/15 text-white'
                          : 'border-white/10 bg-[#111115] text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Font size</span>
                    <span className="tabular-nums text-zinc-200">{settings.rainbowFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={24}
                    value={settings.rainbowFontSize}
                    onChange={(e) => updateSettings({ rainbowFontSize: Number(e.target.value) })}
                    className="shimu-slider mt-1.5"
                    aria-label="Rainbow text font size"
                  />
                </div>
              </div>

              {/* Floating Clock Toggle */}
              <div className="flex flex-col gap-3 py-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Layers className="h-4 w-4 text-zinc-400" />
                    <div>
                      <div className="text-sm font-medium text-zinc-200">Floating Clock Overlay</div>
                      <div className="text-xs text-zinc-500">
                        Drag, resize, and adjust opacity on screen
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={floating.enabled}
                    onClick={() => updateFloating({ enabled: !floating.enabled })}
                    className={`relative flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      floating.enabled ? 'bg-rose-500' : 'bg-zinc-700'
                    }`}
                    aria-label="Toggle floating clock overlay"
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        floating.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                {floating.enabled && (
                  <div className="grid grid-cols-2 gap-4 pt-1">
                    <div>
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Size</span>
                        <span className="tabular-nums">{floating.size}px</span>
                      </div>
                      <input
                        type="range"
                        min={128}
                        max={300}
                        value={floating.size}
                        onChange={(e) => updateFloating({ size: Number(e.target.value) })}
                        className="shimu-slider mt-1"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Opacity</span>
                        <span className="tabular-nums">{Math.round(floating.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={35}
                        max={100}
                        value={Math.round(floating.opacity * 100)}
                        onChange={(e) => updateFloating({ opacity: Number(e.target.value) / 100 })}
                        className="shimu-slider mt-1"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Bengali Speaking Clock ("বাংলাতে সময় বলা") */}
              <div className="flex flex-col gap-3 py-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                    <div>
                      <div className="font-bengali text-sm font-medium text-zinc-200">
                        বাংলাতে সময় বলা
                      </div>
                      <div className="text-xs text-zinc-500">
                        Speaking clock (bn-BD voice)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSpeakNow}
                    className="font-bengali flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition-colors hover:bg-emerald-500/25 whitespace-nowrap cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    সময় বলো
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowVoiceCustomize((v) => !v)}
                    className="font-bengali flex items-center gap-1 text-xs font-medium text-emerald-300/90 hover:text-emerald-200 cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {showVoiceCustomize ? 'কাস্টমাইজ বন্ধ করুন' : 'সময় কাস্টমাইজ করুন'}
                  </button>
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#111115] p-0.5">
                    {([
                      { value: 0, label: 'বন্ধ' },
                      { value: 15, label: '১৫ মি.' },
                      { value: 30, label: '৩০ মি.' },
                      { value: 60, label: '১ ঘণ্টা' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateSettings({ voiceIntervalMinutes: opt.value })}
                        className={`font-bengali rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          settings.voiceIntervalMinutes === opt.value
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {showVoiceCustomize && (
                  <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#111115]/90 p-3.5 text-xs">
                    {/* Custom interval minutes */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bengali text-zinc-300">কত মিনিট পরপর বলবে</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={settings.voiceIntervalMinutes}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(180, Math.round(Number(e.target.value) || 0)));
                            updateSettings({ voiceIntervalMinutes: val });
                          }}
                          aria-label="Custom announcement interval in minutes"
                          className="h-8 w-16 rounded-lg border border-white/10 bg-zinc-950 px-2 text-center text-xs font-medium tabular-nums text-zinc-100 outline-none focus:border-emerald-500"
                        />
                        <span className="font-bengali text-zinc-400">মিনিট</span>
                      </div>
                    </div>

                    {/* Active time window (strict 12-hour Bengali format) */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span className="font-bengali text-[11px] text-zinc-400">শুরু হবে</span>
                        <select
                          value={settings.voiceStartHour}
                          onChange={(e) => updateSettings({ voiceStartHour: Number(e.target.value) })}
                          className="font-bengali h-8 rounded-lg border border-white/10 bg-zinc-950 px-2 text-[11px] text-zinc-100 outline-none focus:border-emerald-500"
                        >
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={h}>
                              {formatHourBn(h)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-bengali text-[11px] text-zinc-400">শেষ হবে</span>
                        <select
                          value={settings.voiceEndHour}
                          onChange={(e) => updateSettings({ voiceEndHour: Number(e.target.value) })}
                          className="font-bengali h-8 rounded-lg border border-white/10 bg-zinc-950 px-2 text-[11px] text-zinc-100 outline-none focus:border-emerald-500"
                        >
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={h}>
                              {formatHourBn(h)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Include Bengali date toggle */}
                    <div className="flex items-center justify-between">
                      <span className="font-bengali text-zinc-300">বাংলা তারিখসহ বলবে</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.voiceIncludeDate}
                        onClick={() => updateSettings({ voiceIncludeDate: !settings.voiceIncludeDate })}
                        className={`relative flex h-5 w-9 items-center rounded-full transition-colors ${
                          settings.voiceIncludeDate ? 'bg-emerald-500' : 'bg-zinc-700'
                        }`}
                        aria-label="Include Bengali date in voice announcement"
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                            settings.voiceIncludeDate ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Specific custom announcement times (12-hour picker) */}
                    <div className="border-t border-white/8 pt-2.5">
                      <div className="font-bengali mb-2 text-[11px] text-zinc-400">
                        নির্দিষ্ট সময় যোগ করুন
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={customVoiceHour12}
                          onChange={(e) => setCustomVoiceHour12(Number(e.target.value))}
                          aria-label="Custom voice hour"
                          className="font-bengali h-8 rounded-lg border border-white/10 bg-zinc-950 px-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                            <option key={h} value={h}>
                              {toBengaliDigits(String(h).padStart(2, '0'))}
                            </option>
                          ))}
                        </select>
                        <span className="text-zinc-500">:</span>
                        <select
                          value={customVoiceMinute}
                          onChange={(e) => setCustomVoiceMinute(Number(e.target.value))}
                          aria-label="Custom voice minute"
                          className="font-bengali h-8 rounded-lg border border-white/10 bg-zinc-950 px-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                        >
                          {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                            <option key={m} value={m}>
                              {toBengaliDigits(String(m).padStart(2, '0'))}
                            </option>
                          ))}
                        </select>
                        <select
                          value={customVoiceAmPm}
                          onChange={(e) => setCustomVoiceAmPm(e.target.value as 'AM' | 'PM')}
                          aria-label="Custom voice AM or PM"
                          className="h-8 rounded-lg border border-white/10 bg-zinc-950 px-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                        >
                          <option value="AM">AM</option>
                          <option value="PM">PM</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleAddCustomVoiceTime}
                          className="font-bengali flex h-8 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          যোগ
                        </button>
                      </div>

                      {Array.isArray(settings.voiceCustomTimes) && settings.voiceCustomTimes.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {settings.voiceCustomTimes.map((ct) => (
                            <span
                              key={ct.id}
                              className="font-bengali inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200"
                            >
                              {formatAlarmTime(ct.hour, ct.minute, settings.useBengaliDigits)}
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomVoiceTime(ct.id)}
                                className="text-emerald-300/70 hover:text-rose-300 cursor-pointer"
                                aria-label="Remove custom voice time"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {spokenPreview && (
                  <p className="font-bengali rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-200">
                    “{spokenPreview}”
                  </p>
                )}
              </div>

              {/* Next Alarm & PWA Install row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
                <button
                  type="button"
                  onClick={() => setActiveTab('alarms')}
                  className="flex items-center gap-2 text-xs text-zinc-400 transition-colors hover:text-zinc-100 cursor-pointer"
                >
                  <AlarmClock className="h-4 w-4 text-rose-400" />
                  {nextActiveAlarm ? (
                    <span className="tabular-nums">
                      Next: {formatAlarmTime(nextActiveAlarm.hour, nextActiveAlarm.minute, settings.useBengaliDigits)} ({getNextAlarmCountdown(nextActiveAlarm.hour, nextActiveAlarm.minute, nextActiveAlarm.repeatDays, snapshot)})
                    </span>
                  ) : (
                    <span>No active alarm · Set one</span>
                  )}
                </button>

                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-white/10 whitespace-nowrap"
                  >
                    Install App (PWA)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'prayer' && (
          <PrayerCompassView
            snapshot={snapshot}
            useBengaliDigits={settings.useBengaliDigits}
            onQuickAddPrayerAlarm={handleAddAlarm}
            heading={compassHeading}
            hasLiveSensor={hasLiveSensor}
            sensorError={sensorError}
            onRequestCompassPermission={requestCompassPermission}
            onManualHeadingChange={(deg) => {
              setHasLiveSensor(false);
              setCompassHeading(deg);
            }}
            cityId={cityId}
            customCoords={customCoords}
            onSelectCity={setCityId}
            onSetCustomCoords={setCustomCoords}
          />
        )}

        {activeTab === 'alarms' && (
          <AlarmsView
            alarms={alarms}
            useBengaliDigits={settings.useBengaliDigits}
            snapshot={snapshot}
            notificationPermission={notificationPermission}
            onRequestNotification={() => void handleRequestNotification()}
            onAddAlarm={handleAddAlarm}
            onToggleAlarm={handleToggleAlarm}
            onDeleteAlarm={handleDeleteAlarm}
            onTestRing={handleTestRing}
          />
        )}

        {activeTab === 'wallpaper' && (
          <WallpaperView
            settings={settings}
            snapshot={snapshot}
            onUpdateSettings={updateSettings}
            compassHeading={compassHeading}
            prayerSchedule={prayerSchedule}
            weather={liveWeather}
          />
        )}

        {activeTab === 'customize' && (
          <CustomizeView
            settings={settings}
            onChange={updateSettings}
            onReset={resetSettings}
          />
        )}

        {activeTab === 'android' && (
          <AndroidProjectView settings={settings} alarms={alarms} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (56px, well below 15% viewport cap) */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-30 grid h-14 grid-cols-6 items-center border-t border-white/10 bg-[#09090b]/92 backdrop-blur-md md:hidden"
        aria-label="Primary navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-rose-400' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Draggable Floating Clock Overlay */}
      <FloatingClockOverlay
        settings={settings}
        state={floating}
        onChange={updateFloating}
        compassHeading={compassHeading}
        prayerSchedule={prayerSchedule}
        weather={liveWeather}
      />

      {/* Active Alarm Ringing Modal */}
      {ringingAlarm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Alarm ringing"
        >
          <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-white/12 bg-[#111115] p-8 text-center shadow-2xl">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
              <BellRing className="h-8 w-8 animate-bounce" />
            </div>
            <p className="font-bengali rainbow-text-animated mt-5 text-2xl font-bold">
              এখনই শুরু করো! Shimu
            </p>
            <p className="mt-2 text-lg font-semibold text-zinc-100">{ringingAlarm.label}</p>
            <p className="font-bengali mt-1 text-sm tabular-nums text-zinc-400">
              {formatAlarmTime(ringingAlarm.hour, ringingAlarm.minute, settings.useBengaliDigits)} · Asia/Dhaka
            </p>
            <div className="mt-7 grid w-full grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleSnoozeAlarm}
                className="h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/10"
              >
                Snooze 5m
              </button>
              <button
                type="button"
                onClick={handleStopAlarm}
                className="h-12 rounded-xl bg-rose-500 text-sm font-semibold text-white transition-colors hover:bg-rose-600"
              >
                Stop Alarm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
