export type DisplayMode = 'clock' | 'both' | 'sandwatch';
export type WallpaperTarget = 'both' | 'lock' | 'home';
export type WallpaperLayout = 'both' | 'clock' | 'sandwatch';
export type BengaliNumeralFont = 'baloo' | 'serif' | 'anek' | 'tiro';
export type MottoOrbitMode = 'red_ring' | 'clockwise' | 'static';

export interface ClockSettings {
  backgroundColor: string;
  borderColor: string;
  hourHandColor: string;
  minuteHandColor: string;
  secondHandColor: string;
  progressRingColor: string;
  rainbowAnimation: boolean;
  rainbowFontSize: number; // px relative to base dial size
  rainbowPositionY: number; // percentage from top of dial (18..42)
  clockSize: number; // percentage scale (65..115)
  brightness: number; // percentage (40..120)
  showDigitalTime: boolean;
  useBengaliDigits: boolean;
  showSparkles: boolean;
  displayMode: DisplayMode;
  sandColor: string;
  multiColorSand: boolean;
  sandWatch4DOrbit: boolean;
  wallpaperTarget: WallpaperTarget;
  wallpaperLayout: WallpaperLayout;
  voiceIntervalMinutes: number; // 0 = off, 1..180 custom minutes
  voiceStartHour: number; // 0..23
  voiceEndHour: number; // 0..23
  voiceIncludeDate: boolean;
  voiceCustomTimes: VoiceCustomTime[];
  bengaliNumFont: BengaliNumeralFont;
  dialImageDataUrl: string | null;
  dialImageOpacity: number; // 0.15..1.0
  dialImageScale: number; // 1.0..2.2
  mottoText: string;
  mottoOrbitMode: MottoOrbitMode;
  mottoSolidColor: string;
}

export interface VoiceCustomTime {
  id: string;
  hour: number; // 0..23 internal
  minute: number; // 0..59
}

export const DEFAULT_CLOCK_SETTINGS: ClockSettings = {
  backgroundColor: '#101116',
  borderColor: '#3f4252',
  hourHandColor: '#f4f4f6',
  minuteHandColor: '#e4e4e7',
  secondHandColor: '#ef4444',
  progressRingColor: '#ef4444',
  rainbowAnimation: true,
  rainbowFontSize: 18,
  rainbowPositionY: 27,
  clockSize: 100,
  brightness: 100,
  showDigitalTime: true,
  useBengaliDigits: true,
  showSparkles: true,
  displayMode: 'both',
  sandColor: '#f59e0b',
  multiColorSand: true,
  sandWatch4DOrbit: true,
  wallpaperTarget: 'both',
  wallpaperLayout: 'both',
  voiceIntervalMinutes: 0,
  voiceStartHour: 6,
  voiceEndHour: 22,
  voiceIncludeDate: true,
  voiceCustomTimes: [],
  bengaliNumFont: 'baloo',
  dialImageDataUrl: null,
  dialImageOpacity: 0.55,
  dialImageScale: 1,
  mottoText: 'এখনই শুরু করো! Shimu',
  mottoOrbitMode: 'red_ring',
  mottoSolidColor: '#fb7185',
};

export interface FloatingClockState {
  enabled: boolean;
  x: number;
  y: number;
  size: number; // px diameter (140..320)
  opacity: number; // 0.35..1.0
}

export const DEFAULT_FLOATING_STATE: FloatingClockState = {
  enabled: false,
  x: 24,
  y: 92,
  size: 224,
  opacity: 0.96,
};

export type AlarmSoundId =
  | 'classic_bell'
  | 'crystal_chime'
  | 'soft_marimba'
  | 'morning_pulse'
  | 'dhaka_temple';

export interface AlarmItem {
  id: string;
  hour: number; // 0-23 (internal)
  minute: number; // 0-59
  label: string;
  enabled: boolean;
  soundId: AlarmSoundId;
  repeatDays: number[]; // 0=Sun..6=Sat (empty = once)
}

export type ActiveTab = 'clock' | 'prayer' | 'alarms' | 'wallpaper' | 'customize' | 'android';

export interface PresetTheme {
  id: string;
  name: string;
  settings: Partial<ClockSettings>;
}
