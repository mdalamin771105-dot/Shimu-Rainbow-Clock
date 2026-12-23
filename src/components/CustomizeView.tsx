import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import {
  BengaliNumeralFont,
  ClockSettings,
  DEFAULT_CLOCK_SETTINGS,
  MottoOrbitMode,
  PresetTheme,
} from '../types';
import { AnalogClock } from './AnalogClock';

function resizeImageToDataUrl(file: File, maxSize = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const MOTTO_ORBIT_OPTIONS: { id: MottoOrbitMode; label: string }[] = [
  { id: 'red_ring', label: 'লাল রিংয়ের সাথে' },
  { id: 'clockwise', label: 'ঘড়ির কাঁটার দিকে' },
  { id: 'static', label: 'স্থির (উপরে)' },
];

const NUMERAL_FONT_OPTIONS: { id: BengaliNumeralFont; label: string; sample: string; family: string }[] = [
  { id: 'baloo', label: 'Baloo Da 2', sample: '১২:৩০', family: "'Baloo Da 2', sans-serif" },
  { id: 'serif', label: 'Noto Serif', sample: '১২:৩০', family: "'Noto Serif Bengali', serif" },
  { id: 'anek', label: 'Anek Bangla', sample: '১২:৩০', family: "'Anek Bangla', sans-serif" },
  { id: 'tiro', label: 'Tiro Bangla', sample: '১২:৩০', family: "'Tiro Bangla', serif" },
];

interface CustomizeViewProps {
  settings: ClockSettings;
  onChange: (next: Partial<ClockSettings>) => void;
  onReset: () => void;
}

const PRESET_THEMES: PresetTheme[] = [
  {
    id: 'obsidian_crimson',
    name: 'Obsidian Crimson',
    settings: {
      backgroundColor: '#101116',
      borderColor: '#3f4252',
      hourHandColor: '#f4f4f6',
      minuteHandColor: '#e4e4e7',
      secondHandColor: '#ef4444',
      progressRingColor: '#ef4444',
    },
  },
  {
    id: 'midnight_cobalt',
    name: 'Midnight Cobalt',
    settings: {
      backgroundColor: '#0b1224',
      borderColor: '#334a78',
      hourHandColor: '#f8fafc',
      minuteHandColor: '#cbd5e1',
      secondHandColor: '#38bdf8',
      progressRingColor: '#f43f5e',
    },
  },
  {
    id: 'emerald_slate',
    name: 'Emerald Slate',
    settings: {
      backgroundColor: '#0c1816',
      borderColor: '#2d5a4f',
      hourHandColor: '#ecfdf5',
      minuteHandColor: '#a7f3d0',
      secondHandColor: '#10b981',
      progressRingColor: '#ef4444',
    },
  },
  {
    id: 'royal_burgundy',
    name: 'Royal Burgundy',
    settings: {
      backgroundColor: '#1a0d14',
      borderColor: '#6b3446',
      hourHandColor: '#fdf2f8',
      minuteHandColor: '#f5d0fe',
      secondHandColor: '#fb7185',
      progressRingColor: '#f43f5e',
    },
  },
];

interface ColorRowProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorRow({ label, value, onChange }: ColorRowProps) {
  return (
    <label className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-sm text-zinc-300">{label}</span>
      <div className="flex items-center gap-2.5">
        <span className="font-mono-code text-xs uppercase tabular-nums text-zinc-500">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded-lg border border-white/15 bg-transparent p-0.5"
          aria-label={label}
        />
      </div>
    </label>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ label, description, checked, onToggle }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <div className="text-sm font-medium text-zinc-200">{label}</div>
        <div className="text-xs text-zinc-500">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-rose-500' : 'bg-zinc-700'
        }`}
        aria-label={label}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function CustomizeView({ settings, onChange, onReset }: CustomizeViewProps) {
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-12">
      {/* Live sticky preview */}
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#111115] p-8 lg:sticky lg:top-24 lg:col-span-5">
        <AnalogClock settings={settings} sizePx={320} />
        <p className="mt-6 text-center text-xs text-zinc-500">
          All changes auto-save locally and are pre-loaded into your exported Android project.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-6 lg:col-span-7">
        {/* Theme presets */}
        <section className="rounded-2xl border border-white/10 bg-[#111115] p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Color Presets</h2>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PRESET_THEMES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.settings)}
                className="flex flex-col items-start gap-2.5 rounded-xl border border-white/10 bg-zinc-950/60 p-3 text-left transition-colors hover:border-white/25"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-4 w-4 rounded-full border border-white/20"
                    style={{ backgroundColor: preset.settings.backgroundColor }}
                  />
                  <span
                    className="h-4 w-4 rounded-full border border-white/20"
                    style={{ backgroundColor: preset.settings.borderColor }}
                  />
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: preset.settings.progressRingColor }}
                  />
                </div>
                <span className="text-xs font-medium text-zinc-200">{preset.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Custom Dial Background Photo */}
        <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#111115] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bengali text-base font-semibold text-zinc-100">
                ঘড়ির ভিতরে ছবি (Dial Photo)
              </h2>
              <p className="text-xs text-zinc-500">
                Upload any photo clipped cleanly inside the circular clock face
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="font-bengali flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-rose-600 whitespace-nowrap">
                <ImagePlus className="h-3.5 w-3.5" />
                {settings.dialImageDataUrl ? 'ছবি পরিবর্তন' : 'ছবি যোগ করুন'}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await resizeImageToDataUrl(file);
                      onChange({ dialImageDataUrl: dataUrl });
                    } catch {
                      // ignore unsupported image
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              {settings.dialImageDataUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ dialImageDataUrl: null })}
                  className="font-bengali flex h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-zinc-300 hover:bg-rose-500/20 hover:text-rose-200 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  মুছুন
                </button>
              )}
            </div>
          </div>

          {settings.dialImageDataUrl && (
            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-bengali">ছবির উজ্জ্বলতা</span>
                  <span className="tabular-nums text-zinc-200">
                    {Math.round((settings.dialImageOpacity ?? 0.55) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round((settings.dialImageOpacity ?? 0.55) * 100)}
                  onChange={(e) => onChange({ dialImageOpacity: Number(e.target.value) / 100 })}
                  className="shimu-slider mt-2"
                  aria-label="Dial photo opacity"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-bengali">ছবির জুম</span>
                  <span className="tabular-nums text-zinc-200">
                    {(settings.dialImageScale ?? 1).toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={22}
                  value={Math.round((settings.dialImageScale ?? 1) * 10)}
                  onChange={(e) => onChange({ dialImageScale: Number(e.target.value) / 10 })}
                  className="shimu-slider mt-2"
                  aria-label="Dial photo zoom"
                />
              </div>
            </div>
          )}
        </section>

        {/* Individual colors */}
        <section className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#111115] px-6 py-4">
          <h2 className="pb-2 text-base font-semibold text-zinc-100">Dial & Hand Colors</h2>
          <ColorRow
            label="Clock Background Color"
            value={settings.backgroundColor}
            onChange={(v) => onChange({ backgroundColor: v })}
          />
          <ColorRow
            label="Clock Border / Bezel Color"
            value={settings.borderColor}
            onChange={(v) => onChange({ borderColor: v })}
          />
          <ColorRow
            label="Hour Hand Color"
            value={settings.hourHandColor}
            onChange={(v) => onChange({ hourHandColor: v })}
          />
          <ColorRow
            label="Minute Hand Color"
            value={settings.minuteHandColor}
            onChange={(v) => onChange({ minuteHandColor: v })}
          />
          <ColorRow
            label="Second Hand Color"
            value={settings.secondHandColor}
            onChange={(v) => onChange({ secondHandColor: v })}
          />
          <ColorRow
            label="Circular Countdown Ring Color"
            value={settings.progressRingColor}
            onChange={(v) => onChange({ progressRingColor: v })}
          />
          <ColorRow
            label="4D Sand Watch Grain Color"
            value={settings.sandColor}
            onChange={(v) => onChange({ sandColor: v })}
          />
        </section>

        {/* Sliders */}
        <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#111115] p-6">
          <h2 className="text-base font-semibold text-zinc-100">Layout, Scale & Motto Text</h2>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="font-bengali text-zinc-300">মটো লেখা (Motto Text)</span>
              {settings.mottoText !== DEFAULT_CLOCK_SETTINGS.mottoText && (
                <button
                  type="button"
                  onClick={() => onChange({ mottoText: DEFAULT_CLOCK_SETTINGS.mottoText })}
                  className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            <input
              type="text"
              value={settings.mottoText}
              maxLength={48}
              onChange={(e) => onChange({ mottoText: e.target.value })}
              placeholder="এখনই শুরু করো! Shimu"
              className="font-bengali h-10 w-full rounded-xl border border-white/12 bg-zinc-950 px-3.5 text-sm text-zinc-100 outline-none focus:border-rose-500"
              aria-label="Custom motto text"
            />
          </div>

          <div>
            <span className="font-bengali mb-2 block text-sm text-zinc-300">
              ঘোরার ধরন (Orbit Mode)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {MOTTO_ORBIT_OPTIONS.map((opt) => {
                const active = (settings.mottoOrbitMode ?? 'red_ring') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ mottoOrbitMode: opt.id })}
                    className={`font-bengali rounded-xl border px-2 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-rose-500 bg-rose-500/15 text-white'
                        : 'border-white/10 bg-zinc-950/60 text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">Motto Text Font Size</span>
              <span className="tabular-nums text-zinc-400">{settings.rainbowFontSize}px</span>
            </div>
            <input
              type="range"
              min={12}
              max={24}
              value={settings.rainbowFontSize}
              onChange={(e) => onChange({ rainbowFontSize: Number(e.target.value) })}
              className="shimu-slider mt-2"
            />
          </div>

          {!settings.rainbowAnimation && (
            <ColorRow
              label="Motto Solid Color"
              value={settings.mottoSolidColor ?? '#fb7185'}
              onChange={(v) => onChange({ mottoSolidColor: v })}
            />
          )}

          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">Clock Size</span>
              <span className="tabular-nums text-zinc-400">{settings.clockSize}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={112}
              value={settings.clockSize}
              onChange={(e) => onChange({ clockSize: Number(e.target.value) })}
              className="shimu-slider mt-2"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">Clock Brightness</span>
              <span className="tabular-nums text-zinc-400">{settings.brightness}%</span>
            </div>
            <input
              type="range"
              min={45}
              max={120}
              value={settings.brightness}
              onChange={(e) => onChange({ brightness: Number(e.target.value) })}
              className="shimu-slider mt-2"
            />
          </div>
        </section>

        {/* Toggles */}
        <section className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#111115] px-6 py-3">
          <ToggleRow
            label="Rainbow Text Animation"
            description="Flow all 7 rainbow colors smoothly across “এখনই শুরু করো! Shimu”"
            checked={settings.rainbowAnimation}
            onToggle={() => onChange({ rainbowAnimation: !settings.rainbowAnimation })}
          />
          <ToggleRow
            label="Sparkle & Glow Particles"
            description="Soft twinkling glints around the upper dial motto"
            checked={settings.showSparkles}
            onToggle={() => onChange({ showSparkles: !settings.showSparkles })}
          />
          <ToggleRow
            label="Multi-Color Rainbow Sand"
            description="Pour layered rainbow sand grains from top to bottom"
            checked={settings.multiColorSand}
            onToggle={() => onChange({ multiColorSand: !settings.multiColorSand })}
          />
          <ToggleRow
            label="4D Sand Watch Auto-Tilt"
            description="Subtle 3D breathing parallax orbit on the 1-minute hourglass"
            checked={settings.sandWatch4DOrbit}
            onToggle={() => onChange({ sandWatch4DOrbit: !settings.sandWatch4DOrbit })}
          />
          <ToggleRow
            label="Digital Time Visibility"
            description="Display digital clock and Bengali date inside the lower dial"
            checked={settings.showDigitalTime}
            onToggle={() => onChange({ showDigitalTime: !settings.showDigitalTime })}
          />
          <ToggleRow
            label="Bengali Numerals (০–৯)"
            description="Switch between Bengali numerals and Latin digits"
            checked={settings.useBengaliDigits}
            onToggle={() => onChange({ useBengaliDigits: !settings.useBengaliDigits })}
          />
          <div className="py-3.5">
            <div className="font-bengali mb-2.5 text-sm font-medium text-zinc-200">
              বাংলা অংক ফন্ট (Numeral Font)
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {NUMERAL_FONT_OPTIONS.map((opt) => {
                const active = (settings.bengaliNumFont ?? 'baloo') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ bengaliNumFont: opt.id })}
                    className={`flex flex-col items-center rounded-xl border px-3 py-2 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-rose-500 bg-rose-500/15 text-white'
                        : 'border-white/10 bg-zinc-950/60 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="text-lg font-bold tabular-nums leading-tight"
                      style={{ fontFamily: opt.family }}
                    >
                      {opt.sample}
                    </span>
                    <span className="mt-0.5 text-[10px] text-zinc-400">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="sr-only">Default background {DEFAULT_CLOCK_SETTINGS.backgroundColor}</div>
      </div>
    </div>
  );
}
