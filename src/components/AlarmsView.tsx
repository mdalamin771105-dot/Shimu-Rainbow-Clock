import { useState } from 'react';
import { Bell, BellOff, Play, Plus, Trash2, Volume2 } from 'lucide-react';
import { AlarmItem, AlarmSoundId } from '../types';
import { ALARM_SOUND_OPTIONS, alarmAudio } from '../utils/alarmAudio';
import {
  BENGALI_SHORT_DAYS,
  DHAKA_TIMEZONE,
  DhakaTimeSnapshot,
  ENGLISH_SHORT_DAYS,
  formatAlarmTime,
  getNextAlarmCountdown,
  pad2,
} from '../utils/bengaliTime';

interface AlarmsViewProps {
  alarms: AlarmItem[];
  useBengaliDigits: boolean;
  snapshot: DhakaTimeSnapshot;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotification: () => void;
  onAddAlarm: (alarm: Omit<AlarmItem, 'id'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onTestRing: (alarm: AlarmItem) => void;
}

export function AlarmsView({
  alarms,
  useBengaliDigits,
  snapshot,
  notificationPermission,
  onRequestNotification,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onTestRing,
}: AlarmsViewProps) {
  const [hour12, setHour12] = useState(snapshot.hours12);
  const [period, setPeriod] = useState<'AM' | 'PM'>(snapshot.ampmEn);
  const [minute, setMinute] = useState((snapshot.minutes + 5) % 60);
  const [label, setLabel] = useState('');
  const [soundId, setSoundId] = useState<AlarmSoundId>('classic_bell');
  const [repeatDays, setRepeatDays] = useState<number[]>([]);

  const toggleRepeatDay = (dayIdx: number) => {
    setRepeatDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hour24 = period === 'AM' ? (hour12 === 12 ? 0 : hour12) : hour12 === 12 ? 12 : hour12 + 12;
    onAddAlarm({
      hour: hour24,
      minute,
      label: label.trim() || 'Shimu Alarm',
      enabled: true,
      soundId,
      repeatDays,
    });
    setLabel('');
    setRepeatDays([]);
  };

  const dayLabels = useBengaliDigits ? BENGALI_SHORT_DAYS : ENGLISH_SHORT_DAYS;

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Create alarm form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#111115] p-6 lg:col-span-5"
      >
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-100">Create Alarm</h2>
          <p className="mt-1 text-sm text-zinc-400">
            12-hour format · Bangladesh Local Time ({DHAKA_TIMEZONE}).
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-medium text-zinc-400">Hour (1–12)</span>
            <select
              value={hour12}
              onChange={(e) => setHour12(Number(e.target.value))}
              className="h-12 rounded-xl border border-white/10 bg-zinc-950 px-3 text-base font-medium tabular-nums text-zinc-100 outline-none focus:border-rose-500"
            >
              {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                <option key={h} value={h}>
                  {pad2(h)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-medium text-zinc-400">Minute</span>
            <select
              value={minute}
              onChange={(e) => setMinute(Number(e.target.value))}
              className="h-12 rounded-xl border border-white/10 bg-zinc-950 px-3 text-base font-medium tabular-nums text-zinc-100 outline-none focus:border-rose-500"
            >
              {Array.from({ length: 60 }, (_, m) => (
                <option key={m} value={m}>
                  :{pad2(m)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-zinc-400">Period</span>
            <div className="grid h-12 grid-cols-2 gap-1 rounded-xl border border-white/10 bg-zinc-950 p-1">
              {(['AM', 'PM'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    period === p ? 'bg-rose-500 text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">Alarm Label</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Morning focus, prayer, study..."
            maxLength={40}
            className="h-11 rounded-xl border border-white/10 bg-zinc-950 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-rose-500"
          />
        </label>

        <div>
          <span className="text-xs font-medium text-zinc-400">Repeat Days (optional)</span>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {dayLabels.map((lbl, idx) => {
              const active = repeatDays.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleRepeatDay(idx)}
                  className={`flex h-10 items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-rose-500 text-white'
                      : 'border border-white/10 bg-zinc-950 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="text-xs font-medium text-zinc-400">Alarm Sound</span>
          <div className="mt-2 flex gap-2">
            <select
              value={soundId}
              onChange={(e) => setSoundId(e.target.value as AlarmSoundId)}
              className="h-11 flex-1 rounded-xl border border-white/10 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-rose-500"
            >
              {ALARM_SOUND_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name} — {opt.description}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => alarmAudio.preview(soundId)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-zinc-950 text-zinc-200 transition-colors hover:bg-white/10"
              aria-label="Preview alarm sound"
              title="Preview sound"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-600"
        >
          <Plus className="h-4 w-4" />
          Add Alarm
        </button>

        {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
            <div className="text-xs text-zinc-400">
              Enable browser notifications so alarms alert even if this tab is unfocused.
            </div>
            <button
              type="button"
              onClick={onRequestNotification}
              className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-white/10 whitespace-nowrap"
            >
              Allow
            </button>
          </div>
        )}
      </form>

      {/* Right: Alarm list */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-100">Saved Alarms</h2>
          <span className="text-xs tabular-nums text-zinc-400">
            {alarms.filter((a) => a.enabled).length} active · {alarms.length} total
          </span>
        </div>

        {alarms.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 bg-[#111115]/60 px-6 py-16 text-center">
            <BellOff className="h-7 w-7 text-zinc-500" />
            <p className="mt-3 text-sm font-medium text-zinc-300">No alarms scheduled yet</p>
            <p className="mt-1 text-xs text-zinc-500">
              Use the panel on the left to add multiple alarms synced to Dhaka time.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/10 bg-[#111115]">
            {alarms.map((alarm) => {
              const soundName =
                ALARM_SOUND_OPTIONS.find((s) => s.id === alarm.soundId)?.name ?? 'Classic Bell';
              const repeatText =
                alarm.repeatDays.length === 0
                  ? 'Once'
                  : alarm.repeatDays.length === 7
                    ? 'Every day'
                    : alarm.repeatDays.map((d) => dayLabels[d]).join(', ');

              return (
                <div
                  key={alarm.id}
                  className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-opacity ${
                    alarm.enabled ? 'opacity-100' : 'opacity-55'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-3">
                      <span
                        className={`text-2xl font-semibold tabular-nums text-zinc-100 ${
                          useBengaliDigits ? 'font-bengali' : 'font-display'
                        }`}
                      >
                        {formatAlarmTime(alarm.hour, alarm.minute, useBengaliDigits)}
                      </span>
                      {alarm.enabled && (
                        <span className="text-xs font-medium tabular-nums text-rose-400">
                          {getNextAlarmCountdown(alarm.hour, alarm.minute, alarm.repeatDays, snapshot)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="text-zinc-200">{alarm.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{repeatText}</span>
                      <span aria-hidden="true">·</span>
                      <span>{soundName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTestRing(alarm)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
                      aria-label={`Test alarm ${alarm.label}`}
                      title="Test alarm ring"
                    >
                      <Play className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAlarm(alarm.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-zinc-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                      aria-label={`Delete alarm ${alarm.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alarm.enabled}
                      onClick={() => onToggleAlarm(alarm.id)}
                      className={`relative flex h-7 w-12 items-center rounded-full transition-colors ${
                        alarm.enabled ? 'bg-rose-500' : 'bg-zinc-700'
                      }`}
                      aria-label={`Toggle alarm ${alarm.label}`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          alarm.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-start gap-3 rounded-2xl border border-white/8 bg-[#111115]/60 p-4 text-xs leading-relaxed text-zinc-400">
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
          <span>
            Web alarms ring while this page is open or installed as a PWA. The exported native Android
            project uses <strong className="font-medium text-zinc-200">AlarmManager.setExactAndAllowWhileIdle</strong>{' '}
            and <strong className="font-medium text-zinc-200">BootReceiver</strong> so alarms fire reliably
            even after screen lock or phone reboot.
          </span>
        </div>
      </div>
    </div>
  );
}
