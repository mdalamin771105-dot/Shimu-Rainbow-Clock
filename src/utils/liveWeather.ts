import { useEffect, useState } from 'react';
import { DhakaTimeSnapshot } from './bengaliTime';
import { DailyPrayerSchedule } from './prayerTimes';

export interface LiveWeatherData {
  temperatureC: number;
  isDay: boolean;
  updatedAt: number;
}

const CACHE_KEY_PREFIX = 'shimu_live_weather_v1_';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

function coordKey(lat: number, lon: number): string {
  return `${CACHE_KEY_PREFIX}${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

function readCache(lat: number, lon: number): LiveWeatherData | null {
  try {
    const raw = localStorage.getItem(coordKey(lat, lon));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LiveWeatherData>;
    if (typeof parsed.temperatureC !== 'number' || Number.isNaN(parsed.temperatureC)) return null;
    if (typeof parsed.isDay !== 'boolean') return null;
    return {
      temperatureC: parsed.temperatureC,
      isDay: parsed.isDay,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeCache(lat: number, lon: number, data: LiveWeatherData): void {
  try {
    localStorage.setItem(coordKey(lat, lon), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function isDaytimeFromSchedule(
  snap: DhakaTimeSnapshot,
  schedule?: DailyPrayerSchedule
): boolean {
  const nowMin = snap.hours24 * 60 + snap.minutes;
  if (schedule) {
    const sunrise = schedule.times.find((t) => t.id === 'sunrise');
    const maghrib = schedule.times.find((t) => t.id === 'maghrib');
    if (sunrise && maghrib) {
      return nowMin >= sunrise.totalMinutes && nowMin < maghrib.totalMinutes;
    }
  }
  return snap.hours24 >= 6 && snap.hours24 < 18;
}

export function useLiveWeather(lat: number, lon: number): LiveWeatherData | null {
  const [weather, setWeather] = useState<LiveWeatherData | null>(() => readCache(lat, lon));

  useEffect(() => {
    let cancelled = false;
    const cached = readCache(lat, lon);
    if (cached) setWeather(cached);

    const fetchWeather = async () => {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
          lat.toFixed(4)
        )}&longitude=${encodeURIComponent(
          lon.toFixed(4)
        )}&current=temperature_2m,is_day&timezone=Asia%2FDhaka`;
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as {
          current?: { temperature_2m?: number; is_day?: number };
        };
        const temp = json?.current?.temperature_2m;
        if (typeof temp !== 'number' || Number.isNaN(temp)) return;
        const isDay = json?.current?.is_day === 1;
        const next: LiveWeatherData = {
          temperatureC: temp,
          isDay,
          updatedAt: Date.now(),
        };
        if (!cancelled) {
          setWeather(next);
          writeCache(lat, lon, next);
        }
      } catch {
        // Keep last cached reading if offline
      }
    };

    void fetchWeather();
    const timer = window.setInterval(() => {
      void fetchWeather();
    }, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [lat, lon]);

  return weather;
}
