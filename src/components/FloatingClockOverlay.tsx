import { useRef, useState } from 'react';
import { GripHorizontal, Minus, Plus, X } from 'lucide-react';
import { ClockSettings, FloatingClockState } from '../types';
import { LiveWeatherData } from '../utils/liveWeather';
import { DailyPrayerSchedule } from '../utils/prayerTimes';
import { AnalogClock } from './AnalogClock';

interface FloatingClockOverlayProps {
  settings: ClockSettings;
  state: FloatingClockState;
  onChange: (next: Partial<FloatingClockState>) => void;
  compassHeading?: number;
  prayerSchedule?: DailyPrayerSchedule;
  weather?: LiveWeatherData | null;
}

export function FloatingClockOverlay({
  settings,
  state,
  onChange,
  compassHeading,
  prayerSchedule,
  weather,
}: FloatingClockOverlayProps) {
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [showControls, setShowControls] = useState(false);

  if (!state.enabled) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: state.x,
      origY: state.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxX = Math.max(12, window.innerWidth - state.size - 12);
    const maxY = Math.max(12, window.innerHeight - state.size - 12);
    onChange({
      x: Math.min(maxX, Math.max(8, dragRef.current.origX + dx)),
      y: Math.min(maxY, Math.max(8, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      className="fixed z-50 flex flex-col items-center touch-none"
      style={{
        left: `${state.x}px`,
        top: `${state.y}px`,
        opacity: state.opacity,
      }}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={() => setShowControls((v) => !v)}
        className="cursor-grab active:cursor-grabbing rounded-full"
        title="Drag to move floating clock"
      >
        <AnalogClock
          settings={settings}
          sizePx={state.size}
          compassHeading={compassHeading}
          prayerSchedule={prayerSchedule}
          weather={weather}
        />
      </div>

      <div className="mt-6 flex items-center gap-1 rounded-xl border border-white/10 bg-zinc-950/90 px-2 py-1 backdrop-blur-md">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="flex h-7 w-7 cursor-grab items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white active:cursor-grabbing"
          aria-label="Drag floating clock"
        >
          <GripHorizontal className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onChange({ size: Math.max(128, state.size - 20) })}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Decrease floating clock size"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onChange({ size: Math.min(300, state.size + 20) })}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Increase floating clock size"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowControls((v) => !v)}
          className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/10 hover:text-white whitespace-nowrap"
        >
          {Math.round(state.opacity * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onChange({ enabled: false })}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
          aria-label="Close floating clock"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {showControls && (
        <div className="mt-1.5 w-48 rounded-xl border border-white/10 bg-zinc-950/95 p-3 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Transparency</span>
            <span className="tabular-nums text-zinc-200">{Math.round(state.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={35}
            max={100}
            value={Math.round(state.opacity * 100)}
            onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
            className="shimu-slider mt-2"
            aria-label="Floating clock transparency"
          />
          <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
            <span>Size</span>
            <span className="tabular-nums text-zinc-200">{state.size}px</span>
          </div>
          <input
            type="range"
            min={128}
            max={300}
            value={state.size}
            onChange={(e) => onChange({ size: Number(e.target.value) })}
            className="shimu-slider mt-2"
            aria-label="Floating clock size"
          />
        </div>
      )}
    </div>
  );
}
