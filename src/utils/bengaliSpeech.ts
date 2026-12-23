import { DhakaTimeSnapshot, toBengaliDigits } from './bengaliTime';

const BENGALI_NUMBER_WORDS: string[] = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'উনত্রিশ', 'ত্রিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'উনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'উনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'উনষাট',
];

const BENGALI_HOUR_TA: Record<number, string> = {
  1: 'একটা',
  2: 'দুইটা',
  3: 'তিনটা',
  4: 'চারটা',
  5: 'পাঁচটা',
  6: 'ছয়টা',
  7: 'সাতটা',
  8: 'আটটা',
  9: 'নয়টা',
  10: 'দশটা',
  11: 'এগারোটা',
  12: 'বারোটা',
};

export interface SpeakOptions {
  includeDate?: boolean;
}

export function buildBengaliSpokenTime(snap: DhakaTimeSnapshot, options: SpeakOptions = {}): string {
  const { includeDate = true } = options;
  const hourWord = BENGALI_HOUR_TA[snap.hours12] ?? `${toBengaliDigits(snap.hours12)}টা`;
  const minPart =
    snap.minutes === 0
      ? 'বাজে'
      : `${BENGALI_NUMBER_WORDS[snap.minutes] ?? toBengaliDigits(snap.minutes)} মিনিট`;
  const base = `এখন ${snap.periodBn} ${hourWord} ${minPart}।`;
  return includeDate ? `${base} আজ ${snap.banglaDate.fullFormatted}।` : base;
}

export function speakBengaliTime(
  snap: DhakaTimeSnapshot,
  options: SpeakOptions = {}
): { phrase: string; usedVoice: boolean } {
  const phrase = buildBengaliSpokenTime(snap, options);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { phrase, usedVoice: false };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(phrase);
    const voices = synth.getVoices();
    const bnVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('bn-bd')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('bn')) ??
      null;

    if (bnVoice) {
      utterance.voice = bnVoice;
      utterance.lang = bnVoice.lang;
    } else {
      utterance.lang = 'bn-BD';
    }
    utterance.rate = 0.94;
    utterance.pitch = 1.0;
    synth.speak(utterance);

    return { phrase, usedVoice: Boolean(bnVoice) };
  } catch {
    return { phrase, usedVoice: false };
  }
}
