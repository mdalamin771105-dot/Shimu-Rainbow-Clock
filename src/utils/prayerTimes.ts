import { DhakaTimeSnapshot, formatAlarmTime, pad2, toBengaliDigits } from './bengaliTime';

export interface CityCoords {
  id: string;
  nameBn: string;
  nameEn: string;
  lat: number;
  lon: number;
}

export const BANGLADESH_CITIES: CityCoords[] = [
  { id: 'dhaka', nameBn: 'ঢাকা', nameEn: 'Dhaka', lat: 23.8103, lon: 90.4125 },
  { id: 'chattogram', nameBn: 'চট্টগ্রাম', nameEn: 'Chattogram', lat: 22.3569, lon: 91.7832 },
  { id: 'sylhet', nameBn: 'সিলেট', nameEn: 'Sylhet', lat: 24.8949, lon: 91.8687 },
  { id: 'rajshahi', nameBn: 'রাজশাহী', nameEn: 'Rajshahi', lat: 24.3745, lon: 88.6042 },
  { id: 'khulna', nameBn: 'খুলনা', nameEn: 'Khulna', lat: 22.8456, lon: 89.5403 },
  { id: 'barishal', nameBn: 'বরিশাল', nameEn: 'Barishal', lat: 22.701, lon: 90.3535 },
  { id: 'rangpur', nameBn: 'রংপুর', nameEn: 'Rangpur', lat: 25.7439, lon: 89.2752 },
  { id: 'mymensingh', nameBn: 'ময়মনসিংহ', nameEn: 'Mymensingh', lat: 24.7471, lon: 90.4203 },
];

export interface PrayerTimeEntry {
  id: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  nameBn: string;
  nameEn: string;
  hour24: number;
  minute: number;
  totalMinutes: number;
  formattedBn: string;
  formattedEn: string;
  isPrayer: boolean;
}

export interface DailyPrayerSchedule {
  times: PrayerTimeEntry[];
  currentPrayerId: PrayerTimeEntry['id'];
  nextPrayer: PrayerTimeEntry;
  elapsedSeconds: number;
  remainingSeconds: number;
  elapsedTextBn: string;
  elapsedTextEn: string;
  countdownTextBn: string;
  countdownTextEn: string;
  qiblaBearingDeg: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function dsin(d: number): number {
  return Math.sin(d * DEG2RAD);
}
function dcos(d: number): number {
  return Math.cos(d * DEG2RAD);
}
function dtan(d: number): number {
  return Math.tan(d * DEG2RAD);
}
function darccos(x: number): number {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}
function darccot(x: number): number {
  return Math.atan(1 / x) * RAD2DEG;
}
function fixAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}
function fixHour(h: number): number {
  return h - 24 * Math.floor(h / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqt: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = fixHour(darctan2(dcos(e) * dsin(L), dcos(L)) / 15);
  const decl = Math.asin(dsin(e) * dsin(L)) * RAD2DEG;
  const eqt = q / 15 - RA;
  return { decl, eqt };
}

function computeHourAngleOffset(lat: number, decl: number, angleDeg: number): number {
  const cosH = (-dsin(angleDeg) - dsin(lat) * dsin(decl)) / (dcos(lat) * dcos(decl));
  return darccos(cosH) / 15;
}

function computeAsrOffset(lat: number, decl: number, shadowFactor: number): number {
  const angle = -darccot(shadowFactor + dtan(Math.abs(lat - decl)));
  return computeHourAngleOffset(lat, decl, angle);
}

/**
 * Great-circle Qibla bearing (clockwise from True North, 0..360 deg).
 */
export function calculateQiblaBearing(lat: number, lon: number): number {
  const kaabaLat = 21.4225;
  const kaabaLon = 39.8262;
  const dLon = (kaabaLon - lon) * DEG2RAD;
  const lat1 = lat * DEG2RAD;
  const lat2 = kaabaLat * DEG2RAD;
  const y = Math.sin(dLon);
  const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(dLon);
  return (Math.atan2(y, x) * RAD2DEG + 360) % 360;
}

/**
 * Official Bangladesh Islamic Foundation / Karachi astronomical standard:
 * Fajr: 18 deg, Isha: 18 deg, Asr: Hanafi (shadow factor 2).
 */
export function computeDailyPrayerTimes(
  snapshot: DhakaTimeSnapshot,
  lat: number,
  lon: number,
  tzOffsetHours = 6 // Asia/Dhaka = UTC+6
): DailyPrayerSchedule {
  const jd = julianDate(snapshot.year, snapshot.monthIndex + 1, snapshot.day) - lon / (15 * 24);
  const { decl, eqt } = sunPosition(jd + 0.5);
  const solarNoon = fixHour(12 + tzOffsetHours - lon / 15 - eqt);

  const fajrH = solarNoon - computeHourAngleOffset(lat, decl, 18);
  const sunriseH = solarNoon - computeHourAngleOffset(lat, decl, 0.833);
  const dhuhrH = solarNoon + 2 / 60; // slight precaution after zenith
  const asrH = solarNoon + computeAsrOffset(lat, decl, 2); // Hanafi
  const maghribH = solarNoon + computeHourAngleOffset(lat, decl, 0.833) + 1 / 60;
  const ishaH = solarNoon + computeHourAngleOffset(lat, decl, 18);

  const toEntry = (
    id: PrayerTimeEntry['id'],
    nameBn: string,
    nameEn: string,
    hoursFloat: number,
    isPrayer: boolean
  ): PrayerTimeEntry => {
    const normalizedMin = ((Math.round(hoursFloat * 60) % 1440) + 1440) % 1440;
    const h24 = Math.floor(normalizedMin / 60);
    const min = normalizedMin % 60;
    return {
      id,
      nameBn,
      nameEn,
      hour24: h24,
      minute: min,
      totalMinutes: normalizedMin,
      formattedBn: formatAlarmTime(h24, min, true),
      formattedEn: formatAlarmTime(h24, min, false),
      isPrayer,
    };
  };

  const times: PrayerTimeEntry[] = [
    toEntry('fajr', 'ফজর', 'Fajr', fajrH, true),
    toEntry('sunrise', 'সূর্যোদয়', 'Sunrise', sunriseH, false),
    toEntry('dhuhr', 'যোহর', 'Dhuhr', dhuhrH, true),
    toEntry('asr', 'আসর', 'Asr', asrH, true),
    toEntry('maghrib', 'মাগরিব', 'Maghrib', maghribH, true),
    toEntry('isha', 'এশা', 'Isha', ishaH, true),
  ];

  const nowTotalSec = snapshot.hours24 * 3600 + snapshot.minutes * 60 + snapshot.seconds;
  const prayerEntries = times.filter((t) => t.isPrayer);

  let currentPrayerId: PrayerTimeEntry['id'] = 'isha';
  let nextPrayer = prayerEntries[0];
  let diffSec = 0;

  for (let i = 0; i < prayerEntries.length; i++) {
    const entrySec = prayerEntries[i].totalMinutes * 60;
    if (nowTotalSec < entrySec) {
      nextPrayer = prayerEntries[i];
      currentPrayerId = i === 0 ? 'isha' : prayerEntries[i - 1].id;
      diffSec = entrySec - nowTotalSec;
      break;
    }
  }

  if (diffSec === 0) {
    // After Isha → next is tomorrow's Fajr
    currentPrayerId = 'isha';
    nextPrayer = prayerEntries[0];
    diffSec = 86400 - nowTotalSec + nextPrayer.totalMinutes * 60;
  }

  const currentPrayerEntry =
    prayerEntries.find((t) => t.id === currentPrayerId) ?? prayerEntries[prayerEntries.length - 1];
  const currentEntrySec = currentPrayerEntry.totalMinutes * 60;
  const elapsedSec =
    nowTotalSec >= currentEntrySec
      ? nowTotalSec - currentEntrySec
      : 86400 - currentEntrySec + nowTotalSec;

  const formatDuration = (totalSec: number) => {
    const safe = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    const en = h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
    const bn = toBengaliDigits(en);
    return { bn, en };
  };

  const elapsedFmt = formatDuration(elapsedSec);
  const remFmt = formatDuration(diffSec);

  return {
    times,
    currentPrayerId,
    nextPrayer,
    elapsedSeconds: elapsedSec,
    remainingSeconds: diffSec,
    elapsedTextBn: elapsedFmt.bn,
    elapsedTextEn: elapsedFmt.en,
    countdownTextBn: remFmt.bn,
    countdownTextEn: remFmt.en,
    qiblaBearingDeg: calculateQiblaBearing(lat, lon),
  };
}
