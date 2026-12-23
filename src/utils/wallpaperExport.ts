import { ClockSettings } from '../types';
import { getDhakaTime, toBengaliDigits } from './bengaliTime';

export interface WallpaperBackdrop {
  id: string;
  name: string;
  subtitle: string;
  type: 'image' | 'gradient';
  imageSrc?: string;
  cssBackground: string;
  canvasStops?: [number, string][];
}

export const WALLPAPER_BACKDROPS: WallpaperBackdrop[] = [
  {
    id: 'dhaka_night',
    name: 'Dhaka Midnight',
    subtitle: 'Architectural night skyline',
    type: 'image',
    imageSrc: '/src/assets/images/wallpaper_night_dhaka_1797856909679.jpg',
    cssBackground: '#0b0d14',
  },
  {
    id: 'obsidian_pure',
    name: 'Obsidian Void',
    subtitle: 'AMOLED battery saver',
    type: 'gradient',
    cssBackground: 'radial-gradient(circle at 50% 35%, #161720 0%, #09090b 65%, #000000 100%)',
    canvasStops: [
      [0, '#161720'],
      [0.65, '#09090b'],
      [1, '#000000'],
    ],
  },
  {
    id: 'crimson_eclipse',
    name: 'Crimson Eclipse',
    subtitle: 'Subtle deep ember vignette',
    type: 'gradient',
    cssBackground: 'radial-gradient(circle at 50% 32%, #2c1015 0%, #12090d 55%, #060608 100%)',
    canvasStops: [
      [0, '#2c1015'],
      [0.55, '#12090d'],
      [1, '#060608'],
    ],
  },
  {
    id: 'indigo_depth',
    name: 'Deep Indigo',
    subtitle: 'Twilight horizon sheen',
    type: 'gradient',
    cssBackground: 'linear-gradient(180deg, #0b1024 0%, #11152b 48%, #09090d 100%)',
    canvasStops: [
      [0, '#0b1024'],
      [0.48, '#11152b'],
      [1, '#09090d'],
    ],
  },
];

const BENGALI_NUMERALS_12 = ['১২', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '১০', '১১'];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawSandWatchOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  bulbH: number,
  remainingFrac: number,
  sandColor: string,
  multiColorSand: boolean
) {
  const neckW = halfW * 0.09;
  const elapsedFrac = 1 - remainingFrac;

  const traceOutline = () => {
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.85, cy - bulbH);
    ctx.bezierCurveTo(cx - halfW * 0.92, cy - bulbH * 0.38, cx - neckW * 2.5, cy - bulbH * 0.14, cx - neckW, cy);
    ctx.bezierCurveTo(cx - neckW * 2.5, cy + bulbH * 0.14, cx - halfW * 0.92, cy + bulbH * 0.38, cx - halfW * 0.85, cy + bulbH);
    ctx.lineTo(cx + halfW * 0.85, cy + bulbH);
    ctx.bezierCurveTo(cx + halfW * 0.92, cy + bulbH * 0.38, cx + neckW * 2.5, cy + bulbH * 0.14, cx + neckW, cy);
    ctx.bezierCurveTo(cx + neckW * 2.5, cy - bulbH * 0.14, cx + halfW * 0.92, cy - bulbH * 0.38, cx + halfW * 0.85, cy - bulbH);
    ctx.closePath();
  };

  traceOutline();
  ctx.fillStyle = 'rgba(12, 14, 22, 0.78)';
  ctx.fill();

  ctx.save();
  traceOutline();
  ctx.clip();

  if (remainingFrac > 0.01) {
    const sandH = bulbH * 0.8 * Math.pow(remainingFrac, 0.72);
    if (multiColorSand) {
      const topGrad = ctx.createLinearGradient(cx, cy - bulbH * 0.85, cx, cy);
      topGrad.addColorStop(0.0, '#a855f7');
      topGrad.addColorStop(0.2, '#38bdf8');
      topGrad.addColorStop(0.45, '#22c55e');
      topGrad.addColorStop(0.7, '#eab308');
      topGrad.addColorStop(1.0, '#ef4444');
      ctx.fillStyle = topGrad;
    } else {
      ctx.fillStyle = sandColor;
    }
    ctx.fillRect(cx - halfW, cy - sandH, halfW * 2, sandH + 2);
  }
  if (elapsedFrac > 0.01) {
    const moundH = bulbH * 0.78 * Math.pow(elapsedFrac, 0.75);
    const baseY = cy + bulbH + 2;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, baseY);
    ctx.quadraticCurveTo(cx, baseY - moundH * 1.4, cx + halfW, baseY);
    ctx.closePath();
    if (multiColorSand) {
      const botGrad = ctx.createLinearGradient(cx, baseY, cx, baseY - bulbH * 0.82);
      botGrad.addColorStop(0.0, '#ef4444');
      botGrad.addColorStop(0.25, '#f97316');
      botGrad.addColorStop(0.5, '#eab308');
      botGrad.addColorStop(0.75, '#22c55e');
      botGrad.addColorStop(1.0, '#a855f7');
      ctx.fillStyle = botGrad;
    } else {
      ctx.fillStyle = sandColor;
    }
    ctx.fill();
  }
  ctx.fillStyle = multiColorSand ? '#eab308' : sandColor;
  ctx.fillRect(cx - 2.5, cy - 2, 5, bulbH);
  ctx.restore();

  traceOutline();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.stroke();

  ctx.fillStyle = '#52525b';
  ctx.fillRect(cx - halfW * 1.08, cy - bulbH - 14, halfW * 2.16, 16);
  ctx.fillRect(cx - halfW * 1.08, cy + bulbH - 2, halfW * 2.16, 16);
}

export async function exportWallpaperPng(
  settings: ClockSettings,
  backdrop: WallpaperBackdrop
): Promise<void> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (backdrop.type === 'image' && backdrop.imageSrc) {
    try {
      const img = await loadImage(backdrop.imageSrc);
      const scale = Math.max(width / img.width, height / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, 0, width, height);
    } catch {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    const grad = ctx.createRadialGradient(width / 2, height * 0.36, 40, width / 2, height * 0.48, height * 0.72);
    const stops = backdrop.canvasStops ?? [
      [0, '#161720'],
      [1, '#09090b'],
    ];
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const snap = getDhakaTime();
  const cx = width / 2;
  const remainingFraction = snap.remainingSeconds / 60;
  const showClock = settings.wallpaperLayout === 'clock' || settings.wallpaperLayout === 'both';
  const showSand = settings.wallpaperLayout === 'sandwatch' || settings.wallpaperLayout === 'both';

  if (showClock) {
    const cy = showSand ? height * 0.34 : height * 0.44;
    const radius = showSand ? 300 : 380;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 70;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 24, 0, Math.PI * 2);
    ctx.fillStyle = settings.backgroundColor;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 22, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = settings.borderColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();

    const sweepAngle = Math.max(0.001, remainingFraction * Math.PI * 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + sweepAngle, false);
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.strokeStyle = settings.progressRingColor;
    ctx.shadowColor = settings.progressRingColor;
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 60; i++) {
      const angle = (i * Math.PI) / 30 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const inner = radius - (isHour ? 38 : 26);
      const outer = radius - 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.lineWidth = isHour ? 5 : 2;
      ctx.strokeStyle = isHour ? 'rgba(244,244,246,0.75)' : 'rgba(244,244,246,0.25)';
      ctx.stroke();
    }

    ctx.font = `600 ${showSand ? 36 : 44}px "Hind Siliguri", sans-serif`;
    ctx.fillStyle = '#f4f4f6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6 - Math.PI / 2;
      const numR = radius - (showSand ? 68 : 82);
      const label = settings.useBengaliDigits ? BENGALI_NUMERALS_12[i] : String(i === 0 ? 12 : i);
      ctx.fillText(label, cx + Math.cos(angle) * numR, cy + Math.sin(angle) * numR);
    }

    const textY = cy - radius + (settings.rainbowPositionY / 100) * (radius * 2);
    const rainbowGrad = ctx.createLinearGradient(cx - 190, textY, cx + 190, textY);
    rainbowGrad.addColorStop(0, '#a855f7');
    rainbowGrad.addColorStop(0.17, '#6366f1');
    rainbowGrad.addColorStop(0.33, '#3b82f6');
    rainbowGrad.addColorStop(0.5, '#22c55e');
    rainbowGrad.addColorStop(0.67, '#eab308');
    rainbowGrad.addColorStop(0.83, '#f97316');
    rainbowGrad.addColorStop(1, '#ef4444');
    ctx.save();
    ctx.font = `700 ${Math.round(settings.rainbowFontSize * (showSand ? 1.65 : 2.1))}px "Hind Siliguri", sans-serif`;
    ctx.fillStyle = rainbowGrad;
    ctx.shadowColor = 'rgba(168,85,247,0.5)';
    ctx.shadowBlur = 16;
    ctx.fillText('এখনই শুরু করো! Shimu', cx, textY);
    ctx.restore();

    const hourAngle = (((snap.hours12 % 12) + snap.minutes / 60 + snap.seconds / 3600) * Math.PI) / 6 - Math.PI / 2;
    const minAngle = ((snap.minutes + snap.fractionalSeconds / 60) * Math.PI) / 30 - Math.PI / 2;
    const secAngle = (snap.fractionalSeconds * Math.PI) / 30 - Math.PI / 2;

    const drawHand = (angle: number, len: number, widthPx: number, color: string, tail = 0) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(angle) * tail, cy - Math.sin(angle) * tail);
      ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
      ctx.lineWidth = widthPx;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();
    };

    drawHand(hourAngle, radius * 0.5, 14, settings.hourHandColor, 26);
    drawHand(minAngle, radius * 0.72, 10, settings.minuteHandColor, 34);
    drawHand(secAngle, radius * 0.84, 5, settings.secondHandColor, 58);

    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = settings.hourHandColor;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = settings.secondHandColor;
    ctx.fill();
  }

  if (showSand) {
    drawSandWatchOnCanvas(
      ctx,
      cx,
      showClock ? height * 0.67 : height * 0.44,
      showClock ? 130 : 210,
      showClock ? 185 : 300,
      remainingFraction,
      settings.sandColor,
      settings.multiColorSand !== false
    );
  }

  ctx.textAlign = 'center';
  ctx.font = '500 32px "Hind Siliguri", sans-serif';
  ctx.fillStyle = 'rgba(244,244,246,0.82)';
  ctx.fillText(snap.dateFormattedBn, cx, height * 0.825);

  ctx.font = '600 30px "Hind Siliguri", sans-serif';
  ctx.fillStyle = '#fcd34d';
  ctx.fillText(snap.banglaDate.fullFormatted, cx, height * 0.855);

  if (settings.showDigitalTime) {
    ctx.font = '700 68px "Hind Siliguri", sans-serif';
    ctx.fillStyle = '#f4f4f6';
    const digitalStr = settings.useBengaliDigits ? `${snap.periodBn} ${snap.timeFormattedBn}` : snap.timeFormattedEn;
    ctx.fillText(digitalStr, cx, height * 0.905);
  }

  const subtitle = settings.useBengaliDigits
    ? `ঢাকা · ${toBengaliDigits(snap.day)} ${snap.monthBn}`
    : 'Asia/Dhaka';
  ctx.font = '400 28px "Outfit", sans-serif';
  ctx.fillStyle = 'rgba(244,244,246,0.45)';
  ctx.fillText(subtitle, cx, height - 105);

  const link = document.createElement('a');
  link.download = `shimu-rainbow-${settings.wallpaperLayout}-${backdrop.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
