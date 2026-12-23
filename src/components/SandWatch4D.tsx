import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { ClockSettings } from '../types';
import { getDhakaTime, pad2, toBengaliDigits } from '../utils/bengaliTime';

interface SandWatch4DProps {
  settings: ClockSettings;
  widthPx?: number;
  heightPx?: number;
  compact?: boolean;
  showControls?: boolean;
  className?: string;
}

interface SandGrain {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  shade: number;
  colorIndex: number;
  glintPhase: number;
  glintSpeed: number;
}

interface BounceGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  colorIndex: number;
  shade: number;
}

interface SlopeGrain {
  side: -1 | 1;
  u: number; // 0 (peak) -> 1 (glass wall edge)
  speed: number;
  size: number;
  colorIndex: number;
  shade: number;
  jitter: number;
}

const RAINBOW_SAND_HEX = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#38bdf8', // Cyan-Blue
  '#6366f1', // Indigo
  '#a855f7', // Violet
] as const;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [245, 158, 11];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shiftColor([r, g, b]: [number, number, number], factor: number, alpha = 1): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgba(${clamp(r)}, ${clamp(g)}, ${clamp(b)}, ${alpha})`;
}

export function SandWatch4D({
  settings,
  widthPx = 280,
  heightPx = 380,
  compact = false,
  showControls = true,
  className = '',
}: SandWatch4DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const countdownRef = useRef<HTMLSpanElement>(null);
  const settingsRef = useRef(settings);
  const lastMinuteRef = useRef<number>(-1);
  const flipStartRef = useRef<number | null>(null);
  const tiltRef = useRef<{ rx: number; ry: number; targetRx: number; targetRy: number }>({
    rx: 0,
    ry: 0,
    targetRx: 0,
    targetRy: 0,
  });
  const grainsRef = useRef<SandGrain[]>([]);
  const bounceRef = useRef<BounceGrain[]>([]);
  const slopeRef = useRef<SlopeGrain[]>([]);
  const [isFlipping, setIsFlipping] = useState(false);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const triggerFlip = () => {
    flipStartRef.current = performance.now();
    setIsFlipping(true);
    window.setTimeout(() => setIsFlipping(false), 900);
  };

  useEffect(() => {
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      tiltRef.current.targetRy = Math.max(-18, Math.min(18, e.gamma * 0.45));
      tiltRef.current.targetRx = Math.max(-14, Math.min(14, (e.beta - 45) * 0.3));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(widthPx * dpr);
    canvas.height = Math.round(heightPx * dpr);

    // Pre-render fine granular sand speckle pattern (zero per-frame cost)
    const noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = 72;
    noiseCanvas.height = 72;
    const nctx = noiseCanvas.getContext('2d');
    if (nctx) {
      for (let i = 0; i < 650; i++) {
        const nx = Math.random() * 72;
        const ny = Math.random() * 72;
        const light = Math.random() > 0.45;
        nctx.fillStyle = light
          ? `rgba(255,255,255,${(0.06 + Math.random() * 0.17).toFixed(3)})`
          : `rgba(0,0,0,${(0.08 + Math.random() * 0.22).toFixed(3)})`;
        nctx.fillRect(nx, ny, Math.random() < 0.8 ? 1 : 1.5, 1);
      }
    }
    const grainPattern = ctx.createPattern(noiseCanvas, 'repeat');

    // Dense realistic falling micro-sand grains pouring from the glass neck
    const grainCount = compact ? 120 : 250;
    grainsRef.current = Array.from({ length: grainCount }, (_, idx) => {
      const fromCenter = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
      return {
        x: fromCenter * 3.4,
        y: Math.random() * Math.max(40, heightPx * 0.35),
        vy: 1.15 + Math.random() * 1.4,
        vx: fromCenter * 0.32,
        size: 0.6 + Math.random() * 0.95,
        alpha: 0.72 + Math.random() * 0.28,
        shade: 0.78 + Math.random() * 0.46,
        colorIndex: idx % RAINBOW_SAND_HEX.length,
        glintPhase: Math.random() * Math.PI * 2,
        glintSpeed: 4 + Math.random() * 8,
      };
    });

    // Subtle sunlit crystalline specks resting in the mound surface
    const glints = Array.from({ length: compact ? 22 : 48 }, () => ({
      nx: (Math.random() - 0.5) * 1.7,
      ny: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 2.0 + Math.random() * 4.0,
      size: 0.65 + Math.random() * 0.75,
    }));

    // Sliding grains drifting down the top chamber funnel toward the neck
    const funnelSlides = Array.from({ length: compact ? 14 : 26 }, () => ({
      side: (Math.random() < 0.5 ? -1 : 1) as -1 | 1,
      u: Math.random(), // 0 (edge) -> 1 (neck)
      speed: 0.008 + Math.random() * 0.014,
      size: 0.65 + Math.random() * 0.65,
      shade: 0.85 + Math.random() * 0.38,
    }));

    bounceRef.current = [];
    slopeRef.current = [];

    const rainbowRgbs = RAINBOW_SAND_HEX.map(hexToRgb);
    let rafId = 0;

    const drawBulbOutline = (cx: number, cy: number, halfW: number, bulbH: number) => {
      const neckW = halfW * 0.085;
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.84, cy - bulbH);
      ctx.bezierCurveTo(
        cx - halfW * 0.92,
        cy - bulbH * 0.38,
        cx - neckW * 2.5,
        cy - bulbH * 0.14,
        cx - neckW,
        cy
      );
      ctx.bezierCurveTo(
        cx - neckW * 2.5,
        cy + bulbH * 0.14,
        cx - halfW * 0.92,
        cy + bulbH * 0.38,
        cx - halfW * 0.84,
        cy + bulbH
      );
      ctx.lineTo(cx + halfW * 0.84, cy + bulbH);
      ctx.bezierCurveTo(
        cx + halfW * 0.92,
        cy + bulbH * 0.38,
        cx + neckW * 2.5,
        cy + bulbH * 0.14,
        cx + neckW,
        cy
      );
      ctx.bezierCurveTo(
        cx + neckW * 2.5,
        cy - bulbH * 0.14,
        cx + halfW * 0.92,
        cy - bulbH * 0.38,
        cx + halfW * 0.84,
        cy - bulbH
      );
      ctx.closePath();
    };

    const drawFrame = (now: number) => {
      const cfg = settingsRef.current;
      const snap = getDhakaTime();

      if (lastMinuteRef.current === -1) {
        lastMinuteRef.current = snap.minutes;
      } else if (lastMinuteRef.current !== snap.minutes) {
        lastMinuteRef.current = snap.minutes;
        flipStartRef.current = now;
      }

      let flipProgress = 0;
      if (flipStartRef.current !== null) {
        const dt = (now - flipStartRef.current) / 880;
        if (dt >= 1) {
          flipStartRef.current = null;
          flipProgress = 0;
        } else {
          flipProgress = dt < 0.5 ? 4 * dt * dt * dt : 1 - Math.pow(-2 * dt + 2, 3) / 2;
        }
      }

      const t = now / 1000;
      const autoRy = cfg.sandWatch4DOrbit ? Math.sin(t * 0.7) * 9.5 : 0;
      const autoRx = cfg.sandWatch4DOrbit ? Math.cos(t * 0.5) * 4.5 : 0;
      tiltRef.current.ry += (tiltRef.current.targetRy + autoRy - tiltRef.current.ry) * 0.08;
      tiltRef.current.rx += (tiltRef.current.targetRx + autoRx - tiltRef.current.rx) * 0.08;

      if (containerRef.current) {
        const flipDeg = flipProgress * 180;
        const scalePulse = flipProgress > 0 ? 1 - Math.sin(flipProgress * Math.PI) * 0.08 : 1;
        containerRef.current.style.transform = `perspective(900px) rotateX(${tiltRef.current.rx.toFixed(2)}deg) rotateY(${tiltRef.current.ry.toFixed(2)}deg) rotateZ(${flipDeg.toFixed(2)}deg) scale(${scalePulse.toFixed(3)})`;
      }

      const remainingFrac = Math.max(0, Math.min(1, snap.remainingSeconds / 60));
      const elapsedFrac = 1 - remainingFrac;

      if (countdownRef.current) {
        const secInt = Math.max(0, Math.ceil(snap.remainingSeconds));
        const label = cfg.useBengaliDigits
          ? `${toBengaliDigits(pad2(secInt))} সে.`
          : `${pad2(secInt)}s`;
        if (countdownRef.current.textContent !== label) {
          countdownRef.current.textContent = label;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, widthPx, heightPx);

      const cx = widthPx / 2;
      const cy = heightPx / 2;
      const halfW = widthPx * 0.34;
      const bulbH = heightPx * 0.36;
      const useMulti = cfg.multiColorSand !== false;
      const sandRgb = hexToRgb(cfg.sandColor || '#f59e0b');
      const activeRainbowIdx = Math.floor((elapsedFrac * RAINBOW_SAND_HEX.length * 1.0) % RAINBOW_SAND_HEX.length);
      const activeRgb = useMulti ? rainbowRgbs[activeRainbowIdx] : sandRgb;
      const parallaxX = tiltRef.current.ry * 0.7;

      // Ambient holographic glow behind hourglass shifting softly with active falling sand color
      const haloGrad = ctx.createRadialGradient(
        cx + parallaxX * 0.6,
        cy,
        8,
        cx,
        cy,
        Math.max(widthPx, heightPx) * 0.48
      );
      haloGrad.addColorStop(0, shiftColor(activeRgb, 1.15, 0.24));
      haloGrad.addColorStop(0.55, 'rgba(139, 92, 246, 0.10)');
      haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, 0, widthPx, heightPx);

      // 4D Orbital Time Rings
      for (let r = 0; r < 2; r++) {
        ctx.save();
        ctx.translate(cx, cy);
        const angle = (r === 0 ? 0.32 : -0.32) + Math.sin(t * 0.6 + r * Math.PI) * 0.14;
        ctx.rotate(angle);
        const ringRx = halfW * (r === 0 ? 1.18 : 1.02);
        const ringRy = bulbH * (r === 0 ? 0.19 : 0.13);

        ctx.beginPath();
        ctx.ellipse(0, 0, ringRx, ringRy, 0, 0, Math.PI * 2);
        ctx.strokeStyle = r === 0 ? shiftColor(activeRgb, 1.2, 0.28) : 'rgba(239, 68, 68, 0.25)';
        ctx.lineWidth = compact ? 1.1 : 1.5;
        ctx.stroke();

        const beadTheta = (snap.fractionalSeconds / 60) * Math.PI * 2 + (r === 0 ? 0 : Math.PI);
        const bx = Math.cos(beadTheta) * ringRx;
        const by = Math.sin(beadTheta) * ringRy;
        ctx.beginPath();
        ctx.arc(bx, by, compact ? 2.6 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = r === 0 ? shiftColor(activeRgb, 1.35, 0.95) : '#ef4444';
        ctx.shadowColor = r === 0 ? RAINBOW_SAND_HEX[activeRainbowIdx] : '#ef4444';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.restore();
      }

      // Metallic Vertical Frame Pillars
      const pillarOffset = halfW * 0.94;
      const capYTop = cy - bulbH - 9;
      const capYBottom = cy + bulbH + 9;
      for (const side of [-1, 1]) {
        const px = cx + side * pillarOffset + parallaxX * 0.15;
        const pillarGrad = ctx.createLinearGradient(px - 3, 0, px + 3, 0);
        pillarGrad.addColorStop(0, '#27272a');
        pillarGrad.addColorStop(0.5, '#71717a');
        pillarGrad.addColorStop(1, '#18181b');
        ctx.fillStyle = pillarGrad;
        ctx.fillRect(px - 2.6, capYTop, 5.2, capYBottom - capYTop);
      }

      // Translucent glass interior fill
      drawBulbOutline(cx, cy, halfW, bulbH);
      const glassChamberGrad = ctx.createLinearGradient(cx - halfW, cy, cx + halfW, cy);
      glassChamberGrad.addColorStop(0, 'rgba(255,255,255,0.10)');
      glassChamberGrad.addColorStop(0.2, 'rgba(18,20,28,0.68)');
      glassChamberGrad.addColorStop(0.5, 'rgba(9,10,16,0.78)');
      glassChamberGrad.addColorStop(0.8, 'rgba(18,20,28,0.68)');
      glassChamberGrad.addColorStop(1, 'rgba(255,255,255,0.12)');
      ctx.fillStyle = glassChamberGrad;
      ctx.fill();

      // Clip inside glass chamber
      ctx.save();
      drawBulbOutline(cx, cy, halfW * 0.94, bulbH * 0.985);
      ctx.clip();

      // TOP CHAMBER SAND (multi-colored stacked bands draining down cleanly 60 -> 0)
      if (remainingFrac > 0.008) {
        const sandHeight = bulbH * 0.82 * Math.pow(remainingFrac, 0.72);
        const topY = cy - 4 - sandHeight;
        const funnelDip = Math.min(sandHeight * 0.45, 16 * elapsedFrac + 3);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - halfW, topY);
        ctx.quadraticCurveTo(cx, topY + funnelDip * 1.35, cx + halfW, topY);
        ctx.lineTo(cx + halfW, cy + 2);
        ctx.lineTo(cx - halfW, cy + 2);
        ctx.closePath();
        ctx.clip();

        if (useMulti) {
          const topBands = ctx.createLinearGradient(cx, cy - bulbH * 0.85, cx, cy);
          topBands.addColorStop(0.0, '#a855f7');
          topBands.addColorStop(0.16, '#6366f1');
          topBands.addColorStop(0.33, '#38bdf8');
          topBands.addColorStop(0.5, '#22c55e');
          topBands.addColorStop(0.67, '#eab308');
          topBands.addColorStop(0.84, '#f97316');
          topBands.addColorStop(1.0, '#ef4444');
          ctx.fillStyle = topBands;
          ctx.fillRect(cx - halfW, topY - 4, halfW * 2, cy - topY + 8);

          // Soft cylindrical 3D shading overlay
          const cylShade = ctx.createLinearGradient(cx - halfW * 0.82, 0, cx + halfW * 0.82, 0);
          cylShade.addColorStop(0, 'rgba(0,0,0,0.34)');
          cylShade.addColorStop(0.45, 'rgba(255,255,255,0.22)');
          cylShade.addColorStop(1, 'rgba(0,0,0,0.38)');
          ctx.fillStyle = cylShade;
          ctx.fillRect(cx - halfW, topY - 4, halfW * 2, cy - topY + 8);
        } else {
          const topSandGrad = ctx.createLinearGradient(cx - halfW * 0.8, topY, cx + halfW * 0.8, cy);
          topSandGrad.addColorStop(0, shiftColor(sandRgb, 0.72, 0.95));
          topSandGrad.addColorStop(0.45, shiftColor(sandRgb, 1.28, 0.98));
          topSandGrad.addColorStop(1, shiftColor(sandRgb, 0.65, 0.95));
          ctx.fillStyle = topSandGrad;
          ctx.fillRect(cx - halfW, topY - 4, halfW * 2, cy - topY + 8);
        }
        if (grainPattern) {
          ctx.fillStyle = grainPattern;
          ctx.fillRect(cx - halfW, topY - 4, halfW * 2, cy - topY + 8);
        }
        ctx.restore();

        // Top surface rim highlight & subtle funnel grains sliding inward toward the neck
        ctx.beginPath();
        ctx.moveTo(cx - halfW * 0.84, topY + 1);
        ctx.quadraticCurveTo(cx, topY + funnelDip * 1.28, cx + halfW * 0.84, topY + 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Tiny sand grains sliding down the concave funnel slope into the neck
        for (const fs of funnelSlides) {
          fs.u += fs.speed;
          if (fs.u >= 1) {
            fs.u = Math.random() * 0.15;
            fs.side = Math.random() < 0.5 ? -1 : 1;
          }
          const tEdge = fs.u; // 0 = outer wall, 1 = center neck
          const startX = cx + fs.side * halfW * 0.72;
          const midX = cx + fs.side * halfW * 0.28;
          const startY = topY + 2;
          const midY = topY + funnelDip * 0.78;
          const endX = cx + fs.side * 1.2;
          const endY = Math.min(cy - 1, topY + funnelDip * 1.32);
          const inv = 1 - tEdge;
          const fx = inv * inv * startX + 2 * inv * tEdge * midX + tEdge * tEdge * endX;
          const fy = inv * inv * startY + 2 * inv * tEdge * midY + tEdge * tEdge * endY;
          ctx.fillStyle = shiftColor(activeRgb, fs.shade * 1.15, 0.72);
          ctx.fillRect(fx, fy, fs.size, fs.size);
        }
      }

      // BOTTOM CHAMBER SAND MOUND (natural conical angle-of-repose sand pile with granular texture)
      const baseMoundH = bulbH * 0.80 * Math.pow(elapsedFrac, 0.76);
      const bottomBaseY = cy + bulbH + 2;
      const peakY = bottomBaseY - baseMoundH;
      const conePeakY = peakY - 10 * Math.sin(elapsedFrac * Math.PI * 0.85);
      const coneEdgeY = peakY + baseMoundH * 0.44;
      const evalConeY = (absFrac: number) => {
        const clamped = Math.max(0, Math.min(1, absFrac));
        // Slight rounded apex transitioning cleanly into linear angle-of-repose slope
        return conePeakY + (coneEdgeY - conePeakY) * Math.pow(clamped, 0.92);
      };

      if (elapsedFrac > 0.005) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - halfW, bottomBaseY);
        ctx.lineTo(cx - halfW, coneEdgeY);
        ctx.quadraticCurveTo(cx - halfW * 0.36, conePeakY + (coneEdgeY - conePeakY) * 0.30, cx, conePeakY);
        ctx.quadraticCurveTo(cx + halfW * 0.36, conePeakY + (coneEdgeY - conePeakY) * 0.30, cx + halfW, coneEdgeY);
        ctx.lineTo(cx + halfW, bottomBaseY);
        ctx.closePath();
        ctx.clip();

        if (useMulti) {
          const bottomBands = ctx.createLinearGradient(cx, bottomBaseY, cx, bottomBaseY - bulbH * 0.82);
          bottomBands.addColorStop(0.0, '#ef4444');
          bottomBands.addColorStop(0.16, '#f97316');
          bottomBands.addColorStop(0.33, '#eab308');
          bottomBands.addColorStop(0.5, '#22c55e');
          bottomBands.addColorStop(0.67, '#38bdf8');
          bottomBands.addColorStop(0.84, '#6366f1');
          bottomBands.addColorStop(1.0, '#a855f7');
          ctx.fillStyle = bottomBands;
          ctx.fillRect(cx - halfW, conePeakY - 16, halfW * 2, bottomBaseY - conePeakY + 20);

          // Natural cone directional lighting (left slightly brighter, right shaded)
          const cylShade = ctx.createLinearGradient(cx - halfW * 0.88, 0, cx + halfW * 0.88, 0);
          cylShade.addColorStop(0, 'rgba(0,0,0,0.34)');
          cylShade.addColorStop(0.38, 'rgba(255,255,255,0.16)');
          cylShade.addColorStop(0.52, 'rgba(255,255,255,0.04)');
          cylShade.addColorStop(1, 'rgba(0,0,0,0.44)');
          ctx.fillStyle = cylShade;
          ctx.fillRect(cx - halfW, conePeakY - 16, halfW * 2, bottomBaseY - conePeakY + 20);
        } else {
          const bottomSandGrad = ctx.createLinearGradient(cx - halfW * 0.85, conePeakY, cx + halfW * 0.85, bottomBaseY);
          bottomSandGrad.addColorStop(0, shiftColor(sandRgb, 0.72, 0.98));
          bottomSandGrad.addColorStop(0.42, shiftColor(sandRgb, 1.24, 0.98));
          bottomSandGrad.addColorStop(0.58, shiftColor(sandRgb, 0.96, 0.98));
          bottomSandGrad.addColorStop(1, shiftColor(sandRgb, 0.56, 0.98));
          ctx.fillStyle = bottomSandGrad;
          ctx.fillRect(cx - halfW, conePeakY - 16, halfW * 2, bottomBaseY - conePeakY + 20);
        }

        // Fine physical grain texture across the bottom sand pile
        if (grainPattern) {
          ctx.fillStyle = grainPattern;
          ctx.fillRect(cx - halfW, conePeakY - 16, halfW * 2, bottomBaseY - conePeakY + 20);
        }

        // Delicate pinpoint crystalline glints catching light on the mound
        for (const gl of glints) {
          const glint = Math.pow(Math.max(0, Math.sin(t * gl.speed + gl.phase)), 8);
          if (glint < 0.25) continue;
          const gx = cx + gl.nx * halfW * 0.52;
          const minY = evalConeY(Math.abs(gl.nx * 0.52)) + 2;
          const gy = minY + gl.ny * Math.max(0, bottomBaseY - minY - 4);
          if (gy >= bottomBaseY - 2) continue;
          ctx.fillStyle = `rgba(255,255,255,${(glint * 0.75).toFixed(3)})`;
          ctx.fillRect(gx, gy, gl.size, gl.size);
        }
        ctx.restore();

        // Soft shaded cone ridge crest highlight (subtle, natural)
        ctx.beginPath();
        ctx.moveTo(cx - halfW * 0.85, coneEdgeY - 0.5);
        ctx.quadraticCurveTo(cx - halfW * 0.36, conePeakY + (coneEdgeY - conePeakY) * 0.30, cx, conePeakY + 0.5);
        ctx.quadraticCurveTo(cx + halfW * 0.36, conePeakY + (coneEdgeY - conePeakY) * 0.30, cx + halfW * 0.85, coneEdgeY - 0.5);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Realistic granular falling sand stream (tight at neck -> gravity-accelerated -> fanning softly)
      const streamBottomY = Math.max(cy + 4, conePeakY + 2);
      const streamSpan = Math.max(10, streamBottomY - cy);
      if (remainingFrac > 0.006 && flipProgress === 0) {
        // Subtle fine translucent core column so the continuous stream feels full and natural
        const coreGrad = ctx.createLinearGradient(cx, cy - 2, cx, streamBottomY);
        if (useMulti) {
          coreGrad.addColorStop(0, shiftColor(activeRgb, 1.05, 0.88));
          coreGrad.addColorStop(0.55, shiftColor(activeRgb, 1.18, 0.78));
          coreGrad.addColorStop(1, shiftColor(rainbowRgbs[(activeRainbowIdx + 1) % RAINBOW_SAND_HEX.length], 1.1, 0.62));
        } else {
          coreGrad.addColorStop(0, shiftColor(sandRgb, 1.05, 0.88));
          coreGrad.addColorStop(0.55, shiftColor(sandRgb, 1.18, 0.76));
          coreGrad.addColorStop(1, shiftColor(sandRgb, 0.96, 0.58));
        }
        ctx.beginPath();
        ctx.moveTo(cx - 1.35, cy - 2);
        ctx.lineTo(cx + 1.35, cy - 2);
        ctx.lineTo(cx + 2.35, streamBottomY);
        ctx.lineTo(cx - 2.35, streamBottomY);
        ctx.closePath();
        ctx.fillStyle = coreGrad;
        ctx.fill();

        // Hairline soft sunlit highlight down the falling stream (delicate, realistic shimmer)
        ctx.beginPath();
        ctx.moveTo(cx - 0.35, cy);
        ctx.lineTo(cx - 0.25, streamBottomY - 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Small soft impact dust halo right where the sand hits the peak
        const dustGrad = ctx.createRadialGradient(cx, streamBottomY, 0.5, cx, streamBottomY, compact ? 7 : 11);
        dustGrad.addColorStop(0, shiftColor(activeRgb, 1.3, 0.38));
        dustGrad.addColorStop(1, shiftColor(activeRgb, 1.1, 0));
        ctx.fillStyle = dustGrad;
        ctx.beginPath();
        ctx.arc(cx, streamBottomY, compact ? 7 : 11, 0, Math.PI * 2);
        ctx.fill();

        // Individual dense micro-sand grains falling under gravity
        const maxBounces = compact ? 18 : 34;
        const maxSlopes = compact ? 24 : 46;
        for (const g of grainsRef.current) {
          const fracY = Math.max(0, Math.min(1, g.y / streamSpan));
          // Realistic free-fall acceleration (slower at neck, faster near impact)
          const speedMult = 0.55 + fracY * 1.65;
          g.y += g.vy * speedMult;
          g.x += g.vx * (0.6 + fracY * 0.65);

          if (cy + g.y >= streamBottomY) {
            // Micro-bounce on peak OR avalanche rolling down the left/right cone slope
            const rPick = Math.random();
            if (rPick < 0.16 && bounceRef.current.length < maxBounces) {
              const dir = Math.random() < 0.5 ? -1 : 1;
              bounceRef.current.push({
                x: cx + (Math.random() - 0.5) * 3.0,
                y: streamBottomY - 0.5,
                vx: dir * (0.35 + Math.random() * 1.25),
                vy: -(0.55 + Math.random() * 1.45),
                life: 0,
                maxLife: 12 + Math.random() * 14,
                size: 0.7 + Math.random() * 0.65,
                colorIndex: g.colorIndex,
                shade: g.shade,
              });
            } else if (rPick < 0.38 && slopeRef.current.length < maxSlopes) {
              slopeRef.current.push({
                side: Math.random() < 0.5 ? -1 : 1,
                u: 0.02 + Math.random() * 0.06,
                speed: 0.012 + Math.random() * 0.024,
                size: 0.7 + Math.random() * 0.75,
                colorIndex: g.colorIndex,
                shade: g.shade,
                jitter: (Math.random() - 0.5) * 1.4,
              });
            }

            // Respawn tightly inside the glass neck
            const fromCenter = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
            g.y = Math.random() * 3.5;
            g.x = fromCenter * 3.2;
            g.vx = fromCenter * 0.34;
            g.vy = 1.1 + Math.random() * 1.45;
            g.colorIndex = useMulti
              ? (activeRainbowIdx + (Math.random() < 0.3 ? 1 : 0)) % RAINBOW_SAND_HEX.length
              : 0;
            g.shade = 0.76 + Math.random() * 0.48;
            g.glintPhase = Math.random() * Math.PI * 2;
          }

          const gRgb = useMulti ? rainbowRgbs[g.colorIndex] : sandRgb;
          const glint = Math.sin(t * g.glintSpeed + g.glintPhase);
          const spreadFactor = 1 + fracY * 1.45;
          const gx = cx + g.x * spreadFactor;
          const gy = cy + g.y;

          // Subtle crystalline sunlit grain glint on ~4% of grains at any instant
          if (glint > 0.96) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.82 * g.alpha).toFixed(3)})`;
            ctx.fillRect(gx - g.size * 0.65, gy - g.size * 0.65, g.size * 1.3, g.size * 1.3);
          } else {
            ctx.fillStyle = shiftColor(gRgb, g.shade, g.alpha);
            // Tiny motion-stretched speck when falling fast near bottom
            const h = g.size * (1 + fracY * 0.95);
            ctx.fillRect(gx - g.size * 0.5, gy - h * 0.5, g.size, h);
          }
        }

        // Update & draw tiny physical sand bounce grains arcing off the cone peak
        const nextBounces: BounceGrain[] = [];
        for (const bp of bounceRef.current) {
          bp.life += 1;
          if (bp.life >= bp.maxLife) continue;
          bp.x += bp.vx;
          bp.y += bp.vy;
          bp.vy += 0.14; // gravity
          const fade = 1 - bp.life / bp.maxLife;
          const bRgb = useMulti ? rainbowRgbs[bp.colorIndex] : sandRgb;
          ctx.fillStyle = shiftColor(bRgb, bp.shade * 1.15, fade * 0.9);
          ctx.fillRect(bp.x, bp.y, bp.size, bp.size);
          nextBounces.push(bp);
        }
        bounceRef.current = nextBounces;

        // Update & draw realistic avalanching sand grains rolling down the cone slopes
        const nextSlopes: SlopeGrain[] = [];
        for (const sg of slopeRef.current) {
          sg.u += sg.speed;
          if (sg.u >= 0.92) continue;
          const sx = cx + sg.side * halfW * 0.85 * sg.u;
          const sy = evalConeY(sg.u) + sg.jitter;
          const fade = Math.min(1, (0.92 - sg.u) * 3.5);
          const sRgb = useMulti ? rainbowRgbs[sg.colorIndex] : sandRgb;
          ctx.fillStyle = shiftColor(sRgb, sg.shade * 1.12, fade * 0.92);
          ctx.fillRect(sx, sy, sg.size, sg.size);
          nextSlopes.push(sg);
        }
        slopeRef.current = nextSlopes;
      } else {
        bounceRef.current = [];
        slopeRef.current = [];
      }

      // 3D glass specular highlights
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.58 + parallaxX * 0.45, cy - bulbH * 0.82);
      ctx.quadraticCurveTo(
        cx - halfW * 0.65 + parallaxX * 0.45,
        cy - bulbH * 0.45,
        cx - halfW * 0.22 + parallaxX * 0.2,
        cy - bulbH * 0.16
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = compact ? 2 : 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + halfW * 0.48 + parallaxX * 0.35, cy + bulbH * 0.28);
      ctx.quadraticCurveTo(
        cx + halfW * 0.62 + parallaxX * 0.35,
        cy + bulbH * 0.58,
        cx + halfW * 0.52 + parallaxX * 0.3,
        cy + bulbH * 0.86
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = compact ? 1.5 : 2.5;
      ctx.stroke();

      ctx.restore();

      // Outer prism rainbow glass rim
      drawBulbOutline(cx, cy, halfW, bulbH);
      const borderGrad = ctx.createLinearGradient(cx - halfW, cy - bulbH, cx + halfW, cy + bulbH);
      borderGrad.addColorStop(0, 'rgba(255,255,255,0.58)');
      borderGrad.addColorStop(0.25, '#f97316');
      borderGrad.addColorStop(0.5, '#22c55e');
      borderGrad.addColorStop(0.75, '#a855f7');
      borderGrad.addColorStop(1, 'rgba(255,255,255,0.44)');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = compact ? 1.6 : 2.2;
      ctx.stroke();

      // Brushed Titanium Top & Bottom Caps
      const drawCap = (yCenter: number) => {
        const capW = halfW * 2.16;
        const capH = compact ? 10 : 15;
        const xLeft = cx - capW / 2;
        const yTop = yCenter - capH / 2;
        const capGrad = ctx.createLinearGradient(xLeft, yTop, xLeft + capW, yTop);
        capGrad.addColorStop(0, '#18181b');
        capGrad.addColorStop(0.22, '#52525b');
        capGrad.addColorStop(0.5, '#e4e4e7');
        capGrad.addColorStop(0.78, '#3f3f46');
        capGrad.addColorStop(1, '#18181b');

        ctx.beginPath();
        ctx.roundRect(xLeft, yTop, capW, capH, 6);
        ctx.fillStyle = capGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      drawCap(cy - bulbH - 6);
      drawCap(cy + bulbH + 6);

      // Center 60-second crimson countdown collar ring (decreases clockwise)
      if (remainingFrac > 0.004) {
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          compact ? 12 : 16,
          -Math.PI / 2 + elapsedFrac * Math.PI * 2,
          -Math.PI / 2 + Math.PI * 2,
          false
        );
        ctx.strokeStyle = cfg.progressRingColor;
        ctx.lineWidth = compact ? 2 : 2.6;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [widthPx, heightPx, compact]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    tiltRef.current.targetRy = nx * 26;
    tiltRef.current.targetRx = -ny * 20;
  };

  const handlePointerLeave = () => {
    tiltRef.current.targetRx = 0;
    tiltRef.current.targetRy = 0;
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative flex items-center justify-center cursor-pointer"
        style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
        title="Move cursor to tilt 4D sand watch"
      >
        <div
          ref={containerRef}
          className="h-full w-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
            className="block"
            aria-label="1-minute 4D multi-colored rainbow sand watch"
          />
        </div>
      </div>

      {showControls && !compact && (
        <div className="mt-2 flex items-center gap-3 text-xs text-zinc-400">
          <span className="font-bengali font-medium tabular-nums text-zinc-200">
            <span ref={countdownRef}>৬০ সে.</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Rainbow 4D Sand Watch</span>
          <button
            type="button"
            onClick={triggerFlip}
            className="ml-1 flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
            aria-label="Flip sand watch"
          >
            <RotateCw className={`h-3 w-3 ${isFlipping ? 'animate-spin' : ''}`} />
            Flip
          </button>
        </div>
      )}
    </div>
  );
}
