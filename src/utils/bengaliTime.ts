const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export const BENGALI_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
] as const;

export const ENGLISH_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

export const BANGLA_CALENDAR_MONTHS = [
  'বৈশাখ',
  'জ্যৈষ্ঠ',
  'আষাঢ়',
  'শ্রাবণ',
  'ভাদ্র',
  'আশ্বিন',
  'কার্তিক',
  'অগ্রহায়ণ',
  'পৌষ',
  'মাঘ',
  'ফাল্গুন',
  'চৈত্র',
] as const;

export const HIJRI_MONTHS_BN = [
  'মুহাররম',
  'সফর',
  'রবিউল আউয়াল',
  'রবিউস সানি',
  'জমাদিউল আউয়াল',
  'জমাদিউস সানি',
  'রজব',
  'শাবান',
  'রমজান',
  'শাওয়াল',
  'জিলকদ',
  'জিলহজ',
] as const;

export const BENGALI_SHORT_DAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'] as const;
export const ENGLISH_SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const DHAKA_TIMEZONE = 'Asia/Dhaka';

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export interface BanglaCalendarDate {
  day: number;
  monthIndex: number; // 0 = Boishakh .. 11 = Choitro
  monthName: string;
  year: number;
  shortFormatted: string; // e.g., ৭ পৌষ ১৪৩৩
  fullFormatted: string; // e.g., ৭ পৌষ ১৪৩৩ বঙ্গাব্দ
}

/**
 * Official Revised Bangla Academy Calendar (Bangladesh, 2019 revision).
 */
export function getBanglaCalendarDate(
  gregYear: number,
  gregMonthIndex: number,
  gregDay: number
): BanglaCalendarDate {
  const isBeforePohelaBoishakh =
    gregMonthIndex < 3 || (gregMonthIndex === 3 && gregDay < 14);
  const startGregYear = isBeforePohelaBoishakh ? gregYear - 1 : gregYear;
  const bnYear = startGregYear - 593;

  const startUtc = Date.UTC(startGregYear, 3, 14); // April 14
  const currentUtc = Date.UTC(gregYear, gregMonthIndex, gregDay);
  let daysElapsed = Math.floor((currentUtc - startUtc) / 86400000);

  const falgunDays = isGregorianLeapYear(startGregYear + 1) ? 30 : 29;
  const monthLengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, falgunDays, 30];

  let monthIndex = 0;
  while (monthIndex < 11 && daysElapsed >= monthLengths[monthIndex]) {
    daysElapsed -= monthLengths[monthIndex];
    monthIndex++;
  }

  const day = daysElapsed + 1;
  const monthName = BANGLA_CALENDAR_MONTHS[monthIndex];
  const shortFormatted = `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(bnYear)}`;
  const fullFormatted = `${shortFormatted} বঙ্গাব্দ`;

  return { day, monthIndex, monthName, year: bnYear, shortFormatted, fullFormatted };
}

export interface HijriCalendarDate {
  day: number;
  monthIndex: number; // 0 = Muharram .. 11 = Dhul Hijjah
  monthName: string;
  year: number;
  shortFormatted: string; // e.g., ১৩ রজব ১৪৪৮
  fullFormatted: string; // e.g., ১৩ রজব ১৪৪৮ হিজরি
}

function getTabularHijriDate(date: Date): { year: number; month: number; day: number } {
  const jd = Math.floor(date.getTime() / 86400000 + 2440587.5) + 0.5;
  const l0 = Math.floor(jd - 1948439.5) + 10632;
  const n = Math.floor((l0 - 1) / 10631);
  let l = l0 - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month: Math.max(1, Math.min(12, month)), day: Math.max(1, Math.min(30, day)) };
}

let cachedHijriFormatter: Intl.DateTimeFormat | null | undefined;

export function getHijriDate(date: Date): HijriCalendarDate {
  if (cachedHijriFormatter === undefined) {
    try {
      cachedHijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        timeZone: DHAKA_TIMEZONE,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
    } catch {
      try {
        cachedHijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic', {
          timeZone: DHAKA_TIMEZONE,
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
        });
      } catch {
        cachedHijriFormatter = null;
      }
    }
  }

  let year = 1448;
  let month = 1;
  let day = 1;
  let parsedOk = false;

  if (cachedHijriFormatter) {
    try {
      const parts = cachedHijriFormatter.formatToParts(date);
      let y = 0;
      let m = 0;
      let d = 0;
      for (const p of parts) {
        if (p.type === 'year') y = parseInt(p.value, 10);
        else if (p.type === 'month') m = parseInt(p.value, 10);
        else if (p.type === 'day') d = parseInt(p.value, 10);
      }
      if (y > 1300 && m >= 1 && m <= 12 && d >= 1 && d <= 30) {
        year = y;
        month = m;
        day = d;
        parsedOk = true;
      }
    } catch {
      parsedOk = false;
    }
  }

  if (!parsedOk) {
    const fb = getTabularHijriDate(date);
    year = fb.year;
    month = fb.month;
    day = fb.day;
  }

  const monthIndex = Math.max(0, Math.min(11, month - 1));
  const monthName = HIJRI_MONTHS_BN[monthIndex];
  const shortFormatted = `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(year)}`;
  const fullFormatted = `${shortFormatted} হিজরি`;
  return { day, monthIndex, monthName, year, shortFormatted, fullFormatted };
}

export interface DhakaTimeSnapshot {
  year: number;
  monthIndex: number; // 0-11
  day: number; // 1-31
  weekdayIndex: number; // 0=Sun..6=Sat
  hours24: number; // 0-23 (internal scheduling only)
  hours12: number; // 1-12 (display)
  minutes: number; // 0-59
  seconds: number; // 0-59
  milliseconds: number; // 0-999
  fractionalSeconds: number; // 0.000..59.999
  remainingSeconds: number; // 60.000..0.001
  periodBn: 'ভোর' | 'সকাল' | 'দুপুর' | 'বিকাল' | 'সন্ধ্যা' | 'রাত';
  ampmEn: 'AM' | 'PM';
  weekdayBn: string;
  monthBn: string;
  dateFormattedBn: string;
  banglaDate: BanglaCalendarDate;
  hijriDate: HijriCalendarDate;
  timeFormattedBn: string;
  timeFormattedEn: string;
  countdownFormattedBn: string;
}

const dhakaPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DHAKA_TIMEZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hour12: false,
});

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getBengaliPeriod(hour24: number): DhakaTimeSnapshot['periodBn'] {
  if (hour24 >= 4 && hour24 < 6) return 'ভোর';
  if (hour24 >= 6 && hour24 < 12) return 'সকাল';
  if (hour24 >= 12 && hour24 < 15) return 'দুপুর';
  if (hour24 >= 15 && hour24 < 18) return 'বিকাল';
  if (hour24 >= 18 && hour24 < 20) return 'সন্ধ্যা';
  return 'রাত';
}

export function getDhakaTime(nowMs: number = Date.now()): DhakaTimeSnapshot {
  const date = new Date(nowMs);
  const parts = dhakaPartsFormatter.formatToParts(date);

  let year = 2026;
  let month = 1;
  let day = 1;
  let weekdayIndex = 0;
  let hours24 = 0;
  let minutes = 0;
  let seconds = 0;

  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'weekday') weekdayIndex = WEEKDAY_MAP[part.value] ?? 0;
    else if (part.type === 'hour') {
      const h = Number(part.value);
      hours24 = h === 24 ? 0 : h;
    } else if (part.type === 'minute') minutes = Number(part.value);
    else if (part.type === 'second') seconds = Number(part.value);
  }

  const milliseconds = date.getMilliseconds();
  const fractionalSeconds = seconds + milliseconds / 1000;
  const remainingSeconds = Math.max(0, 60 - fractionalSeconds);

  const monthIndex = Math.max(0, Math.min(11, month - 1));
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const ampmEn: 'AM' | 'PM' = hours24 >= 12 ? 'PM' : 'AM';
  const periodBn = getBengaliPeriod(hours24);

  const weekdayBn = BENGALI_WEEKDAYS[weekdayIndex];
  const monthBn = BENGALI_MONTHS[monthIndex];
  const banglaDate = getBanglaCalendarDate(year, monthIndex, day);
  const hijriDate = getHijriDate(date);

  const dateFormattedBn = `${weekdayBn}, ${toBengaliDigits(day)} ${monthBn} ${toBengaliDigits(year)}`;
  const timeFormattedBn = `${toBengaliDigits(pad2(hours12))}:${toBengaliDigits(pad2(minutes))}:${toBengaliDigits(pad2(seconds))}`;
  const timeFormattedEn = `${pad2(hours12)}:${pad2(minutes)}:${pad2(seconds)} ${ampmEn}`;
  const countdownSecInt =
    Math.ceil(remainingSeconds) === 60 && fractionalSeconds > 0.05
      ? 60
      : Math.max(0, Math.ceil(remainingSeconds));
  const countdownFormattedBn = `${toBengaliDigits(pad2(countdownSecInt))} সে.`;

  return {
    year,
    monthIndex,
    day,
    weekdayIndex,
    hours24,
    hours12,
    minutes,
    seconds,
    milliseconds,
    fractionalSeconds,
    remainingSeconds,
    periodBn,
    ampmEn,
    weekdayBn,
    monthBn,
    dateFormattedBn,
    banglaDate,
    hijriDate,
    timeFormattedBn,
    timeFormattedEn,
    countdownFormattedBn,
  };
}

export function formatAlarmTime(hour24: number, minute: number, useBengali: boolean): string {
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const raw = `${pad2(h12)}:${pad2(minute)}`;
  const period = useBengali ? getBengaliPeriod(hour24) : hour24 >= 12 ? 'PM' : 'AM';
  return useBengali ? `${period} ${toBengaliDigits(raw)}` : `${raw} ${period}`;
}

export function getNextAlarmCountdown(
  hour24: number,
  minute: number,
  repeatDays: number[],
  nowSnapshot: DhakaTimeSnapshot
): string {
  const nowMinutes = nowSnapshot.hours24 * 60 + nowSnapshot.minutes;
  const targetMinutes = hour24 * 60 + minute;

  let daysAhead = 0;
  if (repeatDays.length === 0) {
    daysAhead = targetMinutes > nowMinutes ? 0 : 1;
  } else {
    for (let offset = 0; offset < 7; offset++) {
      const checkDay = (nowSnapshot.weekdayIndex + offset) % 7;
      if (repeatDays.includes(checkDay)) {
        if (offset === 0 && targetMinutes <= nowMinutes) continue;
        daysAhead = offset;
        break;
      }
    }
  }

  const totalMinutes = daysAhead * 1440 + (targetMinutes - nowMinutes);
  const adjusted = totalMinutes <= 0 ? totalMinutes + 1440 : totalMinutes;
  const h = Math.floor(adjusted / 60);
  const m = adjusted % 60;
  if (h === 0) return `in ${m}m`;
  if (m === 0) return `in ${h}h`;
  return `in ${h}h ${m}m`;
}
