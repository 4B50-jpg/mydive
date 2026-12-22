import React, {useEffect, useRef} from 'react';

export type GalaxyIntroPhase = 'star' | 'blast' | 'sun' | 'solar' | 'welcome' | 'settled';

interface GalaxyCanvasProps {
  /** Incrementing this key replays the full Solar System creation sequence. */
  replayKey?: number;
  /** Emits the current cinematic phase for the overlay greeting. */
  onPhaseChange?: (phase: GalaxyIntroPhase) => void;
  /** Reveals the deep-space starry background once the sequence completes (0..1). */
  onRevealBg?: (progress: number) => void;
}

interface StarParticle {
  angle: number;
  orbitRadius: number;
  burstRadius: number;
  orbitSpeed: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  color: string;
  sunColor: string;
  spinFactor: number;
  eccentricity: number;
  depth: number;
  /** True for the inner particles that condense into the blazing Sun. */
  inSun: boolean;
  /** For solar-system dust particles (0 = Sun, 1 = asteroid belt, 2 = background stars). */
  role: 0 | 1 | 2;
  /** Sun-internal radius ratio when role === 0. */
  sunOffset: number;
  sunAngle: number;
}

interface PlanetDef {
  name: string;
  orbitRatio: number; // fraction of system max radius
  radius: number; // visual radius in px at baseline
  speed: number; // rad / sec
  startAngle: number;
  bodyColors: [string, string, string]; // lit, mid, shadow
  bandColor?: string;
  hasSpot?: boolean;
  hasRing?: boolean;
  ringColor?: string;
  ringInner?: number;
  ringOuter?: number;
  ringTilt?: number;
  hasMoon?: boolean;
  formDelay: number; // 0..1 within solar formation phase
}

interface SolarEmber {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  drift: number;
  phase: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

const GALAXY_COLORS = [
  '255, 255, 255',
  '219, 234, 254',
  '186, 230, 253',
  '254, 243, 199',
  '224, 231, 255',
  '253, 210, 150',
];

const SUN_COLORS = [
  '255, 255, 248',
  '254, 240, 138',
  '253, 186, 116',
  '251, 146, 60',
  '255, 237, 213',
  '245, 158, 11',
];

const PLANETS: PlanetDef[] = [
  {
    name: 'Mercury',
    orbitRatio: 0.23,
    radius: 4.5,
    speed: 0.92,
    startAngle: 0.7,
    bodyColors: ['#e2e8f0', '#94a3b8', '#334155'],
    formDelay: 0.0,
  },
  {
    name: 'Venus',
    orbitRatio: 0.31,
    radius: 7.2,
    speed: 0.68,
    startAngle: 2.35,
    bodyColors: ['#fef3c7', '#d97706', '#451a03'],
    bandColor: 'rgba(255, 251, 235, 0.22)',
    formDelay: 0.08,
  },
  {
    name: 'Earth',
    orbitRatio: 0.41,
    radius: 8.2,
    speed: 0.52,
    startAngle: 4.1,
    bodyColors: ['#60a5fa', '#1d4ed8', '#081b3a'],
    bandColor: 'rgba(52, 211, 153, 0.48)',
    hasMoon: true,
    formDelay: 0.16,
  },
  {
    name: 'Mars',
    orbitRatio: 0.51,
    radius: 6.2,
    speed: 0.41,
    startAngle: 5.55,
    bodyColors: ['#fdba74', '#c2410c', '#431407'],
    bandColor: 'rgba(255, 255, 255, 0.2)',
    formDelay: 0.24,
  },
  {
    name: 'Jupiter',
    orbitRatio: 0.68,
    radius: 17.5,
    speed: 0.24,
    startAngle: 1.25,
    bodyColors: ['#fde68a', '#b45309', '#451a03'],
    bandColor: 'rgba(254, 215, 170, 0.38)',
    hasSpot: true,
    formDelay: 0.36,
  },
  {
    name: 'Saturn',
    orbitRatio: 0.83,
    radius: 14.2,
    speed: 0.18,
    startAngle: 3.35,
    bodyColors: ['#fef08a', '#ca8a04', '#422006'],
    bandColor: 'rgba(254, 249, 195, 0.3)',
    hasRing: true,
    ringColor: '234, 210, 160',
    ringInner: 1.42,
    ringOuter: 2.38,
    ringTilt: -0.32,
    formDelay: 0.46,
  },
  {
    name: 'Uranus',
    orbitRatio: 0.94,
    radius: 10.2,
    speed: 0.13,
    startAngle: 5.05,
    bodyColors: ['#cffafe', '#06b6d4', '#083344'],
    hasRing: true,
    ringColor: '165, 243, 252',
    ringInner: 1.38,
    ringOuter: 1.72,
    ringTilt: 0.55,
    formDelay: 0.56,
  },
  {
    name: 'Neptune',
    orbitRatio: 1.04,
    radius: 9.8,
    speed: 0.095,
    startAngle: 0.15,
    bodyColors: ['#93c5fd', '#2563eb', '#0f172a'],
    bandColor: 'rgba(186, 230, 253, 0.25)',
    formDelay: 0.64,
  },
];

// Timeline (ms): Small star -> Blast -> Particles form Sun -> Solar System orbits -> Welcome to UV -> Settle
const T_STAR_END = 720;
const T_BLAST_END = 1560;
const T_SUN_END = 3050;
const T_SOLAR_FORMED = 6150;
const T_WELCOME_END = 8250;
const T_SETTLED = 9050;

const ORBIT_TILT = 0.42; // 3D elliptical inclination ratio (ry / rx)

function createParticles(count: number, maxDim: number): StarParticle[] {
  const list: StarParticle[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    const role: 0 | 1 | 2 = r < 0.3 ? 0 : r < 0.52 ? 1 : 2;
    const rNorm = Math.pow(Math.random(), 0.78);
    list.push({
      angle: Math.random() * Math.PI * 2,
      orbitRadius: 40 + rNorm * maxDim * 0.62,
      burstRadius: maxDim * (0.24 + Math.random() * 0.64),
      orbitSpeed:
        role === 1
          ? 0.22 + Math.random() * 0.14
          : (0.018 + (1 - rNorm) * 0.04) * (Math.random() < 0.12 ? -0.5 : 1),
      size: role === 0 ? 1.1 + Math.random() * 1.9 : role === 1 ? 0.8 + Math.random() * 1.1 : 0.6 + Math.random() * 1.45,
      alpha: 0.4 + Math.random() * 0.6,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.4 + Math.random() * 2.8,
      color: GALAXY_COLORS[Math.floor(Math.random() * GALAXY_COLORS.length)],
      sunColor: SUN_COLORS[Math.floor(Math.random() * SUN_COLORS.length)],
      spinFactor: 1.4 + Math.random() * 2.8,
      eccentricity: 0.78 + Math.random() * 0.22,
      depth: 0.45 + Math.random() * 0.55,
      inSun: role === 0,
      role,
      sunOffset: Math.sqrt(Math.random()),
      sunAngle: Math.random() * Math.PI * 2,
    });
  }
  return list;
}

function createEmbers(count: number): SolarEmber[] {
  const list: SolarEmber[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      angle: Math.random() * Math.PI * 2,
      radius: 1.12 + Math.random() * 0.95,
      speed: 0.22 + Math.random() * 0.36,
      size: 0.9 + Math.random() * 1.8,
      drift: 0.05 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return list;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function mixColorRgb(c1: string, c2: string, t: number): string {
  const a = c1.split(',').map((n) => Number(n.trim()));
  const b = c2.split(',').map((n) => Number(n.trim()));
  return `${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(a[2] + (b[2] - a[2]) * t)}`;
}

export const GalaxyCanvas: React.FC<GalaxyCanvasProps> = ({
  replayKey = 0,
  onPhaseChange,
  onRevealBg,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const onRevealBgRef = useRef(onRevealBg);
  onPhaseChangeRef.current = onPhaseChange;
  onRevealBgRef.current = onRevealBg;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: StarParticle[] = [];
    let embers: SolarEmber[] = [];
    const shooters: ShootingStar[] = [];
    let nextShooterAt = T_SETTLED + 1800;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 640 ? 340 : 580;
      particles = createParticles(count, Math.max(width, height));
      embers = createEmbers(width < 640 ? 24 : 42);
    };

    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let currentPhase: GalaxyIntroPhase = prefersReduced ? 'settled' : 'star';
    let lastReveal = -1;
    let rafId = 0;

    const emitPhase = (phase: GalaxyIntroPhase) => {
      if (phase !== currentPhase) {
        currentPhase = phase;
        onPhaseChangeRef.current?.(phase);
      }
    };

    if (prefersReduced) {
      onPhaseChangeRef.current?.('settled');
      onRevealBgRef.current?.(1);
    } else {
      onPhaseChangeRef.current?.('star');
      onRevealBgRef.current?.(0);
    }

    const drawLensCross = (cx: number, cy: number, radius: number, alpha: number, color: string) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        ctx.save();
        ctx.rotate(angle);
        const len = angle % (Math.PI / 2) === 0 ? radius : radius * 0.56;
        const g = ctx.createLinearGradient(-len, 0, len, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, `rgba(${color}, ${alpha})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = angle % (Math.PI / 2) === 0 ? 2.1 : 1.05;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };

    const drawHeroStar = (x: number, y: number, radius: number, alpha: number) => {
      if (alpha <= 0.01) return;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 7.5);
      halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      halo.addColorStop(0.2, `rgba(254, 240, 138, ${alpha * 0.85})`);
      halo.addColorStop(0.5, `rgba(251, 146, 60, ${alpha * 0.28})`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, radius * 7.5, 0, Math.PI * 2);
      ctx.fill();

      drawLensCross(x, y, radius * 5.8, alpha * 0.88, '255, 251, 235');

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawCinematicSun = (
      cx: number,
      cy: number,
      sunRadius: number,
      intensity: number,
      tSec: number,
    ) => {
      if (intensity <= 0.01 || sunRadius <= 1) return;

      // Soft corona outer atmosphere
      const haloR = sunRadius * 3.8;
      const halo = ctx.createRadialGradient(cx, cy, sunRadius * 0.15, cx, cy, haloR);
      halo.addColorStop(0, `rgba(255, 255, 245, ${0.96 * intensity})`);
      halo.addColorStop(0.24, `rgba(254, 240, 138, ${0.72 * intensity})`);
      halo.addColorStop(0.42, `rgba(251, 146, 60, ${0.42 * intensity})`);
      halo.addColorStop(0.68, `rgba(234, 88, 12, ${0.14 * intensity})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating corona rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tSec * 0.18);
      const rayCount = 24;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2;
        const wave = 0.85 + 0.28 * Math.sin(tSec * 2.6 + i * 1.9);
        const rLen = sunRadius * (1.42 + (i % 4 === 0 ? 0.68 : i % 2 === 0 ? 0.34 : 0.14)) * wave;
        ctx.save();
        ctx.rotate(a);
        const rg = ctx.createLinearGradient(sunRadius * 0.6, 0, rLen, 0);
        rg.addColorStop(0, `rgba(255, 251, 235, ${0.48 * intensity})`);
        rg.addColorStop(0.5, `rgba(251, 146, 60, ${0.22 * intensity})`);
        rg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.strokeStyle = rg;
        ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(sunRadius * 0.6, 0);
        ctx.lineTo(rLen, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Solar surface embers orbiting tightly inside corona
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const ea = e.angle + tSec * e.speed;
        const er = sunRadius * (e.radius + Math.sin(tSec * 2.1 + e.phase) * e.drift);
        const ex = cx + Math.cos(ea) * er;
        const ey = cy + Math.sin(ea) * er;
        const eaAlpha = (0.35 + 0.65 * Math.abs(Math.sin(tSec * 3.1 + e.phase))) * intensity;
        ctx.fillStyle = `rgba(254, 240, 138, ${eaAlpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(ex, ey, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Photosphere core disc
      const disc = ctx.createRadialGradient(
        cx - sunRadius * 0.16,
        cy - sunRadius * 0.16,
        sunRadius * 0.04,
        cx,
        cy,
        sunRadius,
      );
      disc.addColorStop(0, `rgba(255, 255, 255, ${intensity})`);
      disc.addColorStop(0.42, `rgba(254, 249, 195, ${0.98 * intensity})`);
      disc.addColorStop(0.74, `rgba(251, 191, 36, ${0.95 * intensity})`);
      disc.addColorStop(0.92, `rgba(249, 115, 22, ${0.9 * intensity})`);
      disc.addColorStop(1, `rgba(194, 65, 12, ${0.72 * intensity})`);
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle animated convection arcs across surface
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-tSec * 0.35);
      for (let i = 0; i < 6; i++) {
        const arcStart = (i / 6) * Math.PI * 2;
        const arcLen = 0.45 + 0.25 * Math.sin(tSec * 1.9 + i);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 * intensity})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, sunRadius * (0.52 + (i % 3) * 0.16), arcStart, arcStart + arcLen);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSaturnOrUranusRing = (
      px: number,
      py: number,
      pr: number,
      planet: PlanetDef,
      alpha: number,
      half: 'back' | 'front',
    ) => {
      if (!planet.hasRing || !planet.ringColor) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(planet.ringTilt ?? -0.3);
      const startA = half === 'back' ? Math.PI : 0;
      const endA = half === 'back' ? Math.PI * 2 : Math.PI;
      const inner = pr * (planet.ringInner ?? 1.4);
      const outer = pr * (planet.ringOuter ?? 2.25);

      const steps = planet.name === 'Saturn' ? 5 : 2;
      for (let i = 0; i < steps; i++) {
        const frac = i / Math.max(1, steps - 1);
        const r = inner + (outer - inner) * frac;
        const bandA =
          planet.name === 'Saturn'
            ? (i === 2 ? 0.18 : i === 0 || i === 4 ? 0.5 : 0.72) * alpha
            : 0.42 * alpha;
        ctx.strokeStyle = `rgba(${planet.ringColor}, ${bandA})`;
        ctx.lineWidth = planet.name === 'Saturn' ? Math.max(1.2, (outer - inner) / steps) : 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.34, 0, startA, endA);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawPlanet = (
      planet: PlanetDef,
      px: number,
      py: number,
      cx: number,
      cy: number,
      scale: number,
      alpha: number,
      tSec: number,
    ) => {
      if (alpha <= 0.01) return;
      const pr = planet.radius * scale;
      if (pr <= 0.5) return;

      // Angle pointing toward the Sun for realistic day/night shading
      const toSunAngle = Math.atan2(cy - py, cx - px);
      const lx = px + Math.cos(toSunAngle) * pr * 0.48;
      const ly = py + Math.sin(toSunAngle) * pr * 0.48;

      // Back half of planetary ring
      drawSaturnOrUranusRing(px, py, pr, planet, alpha, 'back');

      // Subtle atmospheric rim glow facing the Sun
      const atm = ctx.createRadialGradient(lx, ly, pr * 0.6, px, py, pr * 1.48);
      atm.addColorStop(0, `${planet.bodyColors[0]}44`);
      atm.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = atm;
      ctx.beginPath();
      ctx.arc(px, py, pr * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Main lit sphere
      const bodyGrad = ctx.createRadialGradient(lx, ly, pr * 0.08, px, py, pr * 1.05);
      bodyGrad.addColorStop(0, planet.bodyColors[0]);
      bodyGrad.addColorStop(0.55, planet.bodyColors[1]);
      bodyGrad.addColorStop(1, planet.bodyColors[2]);

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(px - pr - 1, py - pr - 1, pr * 2 + 2, pr * 2 + 2);

      // Cloud / surface bands
      if (planet.bandColor) {
        ctx.fillStyle = planet.bandColor;
        const bandOffsets = [-0.46, -0.1, 0.22, 0.52];
        for (let i = 0; i < bandOffsets.length; i++) {
          ctx.beginPath();
          ctx.ellipse(
            px,
            py + pr * bandOffsets[i],
            pr * 1.1,
            pr * (0.1 + (i % 2) * 0.06),
            planet.name === 'Earth' ? -0.18 : 0.08,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      // Great Red Spot on Jupiter
      if (planet.hasSpot) {
        const spotOffset = Math.sin(tSec * 0.4) * pr * 0.25;
        ctx.fillStyle = 'rgba(194, 65, 12, 0.72)';
        ctx.beginPath();
        ctx.ellipse(px + spotOffset, py + pr * 0.28, pr * 0.26, pr * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Earth's orbiting Moon
      if (planet.hasMoon) {
        const moonA = tSec * 1.9;
        const mx = px + Math.cos(moonA) * pr * 2.05;
        const my = py + Math.sin(moonA) * pr * 1.12;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(1.6, pr * 0.26), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Front half of planetary ring
      drawSaturnOrUranusRing(px, py, pr, planet, alpha, 'front');
    };

    const drawFrame = (now: number) => {
      const elapsed = now - startTime;
      const tSec = elapsed * 0.001;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxDim = Math.max(width, height);
      const minDim = Math.min(width, height);
      const isMobile = width < 640;

      // Solar system footprint calibrated to stay crisp inside viewport
      const systemRadius = Math.min(width * 0.44, height * 0.62, isMobile ? 220 : 520);
      const baseSunR = Math.min(54, Math.max(30, systemRadius * 0.125));
      const planetScale = isMobile ? 0.74 : Math.min(1.18, Math.max(0.86, systemRadius / 440));

      ctx.clearRect(0, 0, width, height);

      if (!prefersReduced) {
        if (elapsed < T_STAR_END) emitPhase('star');
        else if (elapsed < T_BLAST_END) emitPhase('blast');
        else if (elapsed < T_SUN_END) emitPhase('sun');
        else if (elapsed < T_SOLAR_FORMED) emitPhase('solar');
        else if (elapsed < T_SETTLED) emitPhase('welcome');
        else emitPhase('settled');
      }

      // Gently reveal deep space Milky Way backdrop after the solar system sequence finishes
      const bgProgress = prefersReduced
        ? 1
        : Math.max(0, Math.min(1, (elapsed - (T_WELCOME_END - 550)) / 1400));
      const roundedBg = Math.round(bgProgress * 50) / 50;
      if (roundedBg !== lastReveal) {
        lastReveal = roundedBg;
        onRevealBgRef.current?.(bgProgress);
      }

      // Fade factor for the solar system itself as it settles smoothly into the live UV chat background
      const solarFadeOut = prefersReduced
        ? 0
        : elapsed < T_WELCOME_END
          ? 1
          : Math.max(0, 1 - (elapsed - T_WELCOME_END) / (T_SETTLED - T_WELCOME_END + 420));

      // Subtle camera zoom easing out to reveal the entire solar system
      const camZoom = prefersReduced
        ? 1
        : elapsed < T_SUN_END
          ? 1.1 - (elapsed / T_SUN_END) * 0.06
          : elapsed < T_SETTLED
            ? 1.04 - ((elapsed - T_SUN_END) / (T_SETTLED - T_SUN_END)) * 0.04
            : 1;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cx, -cy);

      // Background & star-blast particles + Sun condensation + Asteroid belt
      const blastT = prefersReduced ? 1 : Math.max(0, Math.min(1, (elapsed - T_STAR_END) / (T_BLAST_END - T_STAR_END)));
      const sunGatherT = prefersReduced ? 0 : Math.max(0, Math.min(1, (elapsed - T_BLAST_END) / (T_SUN_END - T_BLAST_END)));
      const beltFormT = prefersReduced ? 0 : Math.max(0, Math.min(1, (elapsed - T_SUN_END) / 1800));
      const blastEase = easeOutCubic(blastT);
      const sunGatherEase = easeInOutCubic(sunGatherT);
      const beltEase = easeInOutCubic(beltFormT);

      const beltInner = systemRadius * 0.565;
      const beltOuter = systemRadius * 0.615;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        let x: number;
        let y: number;
        let drawStreak = false;
        let alphaMult = 1;
        let rgb = p.color;
        let pSize = p.size;

        if (prefersReduced) {
          if (p.role === 0) continue;
          const theta = p.angle;
          x = cx + Math.cos(theta) * p.orbitRadius;
          y = cy + Math.sin(theta) * p.orbitRadius * p.eccentricity;
          alphaMult = 0.72 * p.depth;
        } else if (elapsed < T_STAR_END) {
          // Draw only faint ambient specks before the blast
          if (p.role !== 2 || i % 3 !== 0) continue;
          x = cx + Math.cos(p.angle) * p.orbitRadius;
          y = cy + Math.sin(p.angle) * p.orbitRadius * p.eccentricity;
          alphaMult = 0.32 * p.depth;
        } else if (elapsed < T_BLAST_END) {
          // Every particle explodes outward from the small star!
          const dist = 4 + blastEase * p.burstRadius;
          const theta = p.angle + blastEase * p.spinFactor * 0.22;
          x = cx + Math.cos(theta) * dist;
          y = cy + Math.sin(theta) * dist * p.eccentricity;
          drawStreak = true;
          rgb = p.inSun ? mixColorRgb(p.color, p.sunColor, blastEase * 0.8) : p.color;
          alphaMult = 0.96;
        } else if (p.inSun) {
          // Core particles pull straight into the blazing Sun sphere!
          const targetR = baseSunR * p.sunOffset * 0.96;
          const dist = p.burstRadius * (1 - sunGatherEase) + targetR * sunGatherEase;
          const theta =
            p.angle +
            p.spinFactor * (0.22 + sunGatherEase * 2.2) +
            tSec * (0.4 + p.sunOffset * 0.8);
          x = cx + Math.cos(theta) * dist;
          y = cy + Math.sin(theta) * dist * (p.eccentricity * (1 - sunGatherEase) + sunGatherEase);
          rgb = mixColorRgb(p.color, p.sunColor, Math.min(1, 0.4 + sunGatherEase * 0.6));
          drawStreak = sunGatherT < 0.85;
          pSize = p.size * (1 + sunGatherEase * 0.25);
          alphaMult = elapsed < T_SUN_END ? 0.95 : solarFadeOut * Math.max(0, 1 - beltFormT * 0.65);
        } else if (p.role === 1) {
          // Remaining mid particles settle into the shimmering asteroid belt between Mars & Jupiter
          const beltR = beltInner + (i % 100) / 100 * (beltOuter - beltInner);
          const dist = p.burstRadius * (1 - beltEase) + beltR * beltEase;
          const theta = p.angle + tSec * p.orbitSpeed * (0.4 + beltEase * 0.6);
          x = cx + Math.cos(theta) * dist;
          y = cy + Math.sin(theta) * dist * (p.eccentricity * (1 - beltEase) + ORBIT_TILT * beltEase);
          rgb = mixColorRgb(p.color, '254, 243, 199', beltEase * 0.55);
          alphaMult = 0.65 * (0.45 + 0.55 * solarFadeOut);
        } else {
          // Outer particles drift into deep calm starfield
          const dist = p.burstRadius * (1 - sunGatherEase * 0.35) + p.orbitRadius * (sunGatherEase * 0.35);
          const theta = p.angle + tSec * p.orbitSpeed * 0.45;
          x = cx + Math.cos(theta) * dist;
          y = cy + Math.sin(theta) * dist * p.eccentricity;
          alphaMult = 0.78 * p.depth;
        }

        const twinkle = prefersReduced
          ? 1
          : 0.62 + 0.38 * Math.sin(tSec * p.twinkleSpeed + p.twinklePhase);
        const alpha = Math.max(0, p.alpha * twinkle * alphaMult);
        if (alpha <= 0.01) continue;

        if (drawStreak) {
          const prevX = cx + (x - cx) * 0.86;
          const prevY = cy + (y - cy) * 0.86;
          ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.65})`;
          ctx.lineWidth = pSize;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, pSize, 0, Math.PI * 2);
        ctx.fill();
      }

      // Phase 1: Small pulsing star before blast
      if (!prefersReduced && elapsed < T_STAR_END + 120) {
        const p = Math.min(1, elapsed / T_STAR_END);
        const pulse = 1 + 0.25 * Math.sin(elapsed * 0.032);
        const starR = (2.4 + p * 5.4) * pulse;
        drawHeroStar(cx, cy, starR, elapsed < T_STAR_END ? 1 : Math.max(0, 1 - (elapsed - T_STAR_END) / 120));
      }

      // Phase 2: Blast shockwaves & central flash
      if (!prefersReduced && elapsed >= T_STAR_END && elapsed < T_SUN_END) {
        for (const ring of [
          {offset: 0, col: '254, 243, 199', lw: 4.8, alpha: 0.82},
          {offset: 130, col: '251, 146, 60', lw: 3.0, alpha: 0.56},
          {offset: 260, col: '125, 211, 252', lw: 1.9, alpha: 0.42},
        ]) {
          const ringT = (elapsed - T_STAR_END - ring.offset) / 1120;
          if (ringT > 0 && ringT < 1) {
            const r = easeOutCubic(ringT) * maxDim * 0.72;
            ctx.strokeStyle = `rgba(${ring.col}, ${(1 - ringT) * ring.alpha})`;
            ctx.lineWidth = Math.max(0.8, ring.lw * (1 - ringT));
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        if (elapsed < T_STAR_END + 520) {
          const flashT = (elapsed - T_STAR_END) / 520;
          const flashA = Math.pow(1 - Math.max(0, flashT), 2) * 0.9;
          const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.48);
          fg.addColorStop(0, `rgba(255, 255, 255, ${flashA})`);
          fg.addColorStop(0.32, `rgba(254, 240, 138, ${flashA * 0.6})`);
          fg.addColorStop(0.65, `rgba(251, 146, 60, ${flashA * 0.2})`);
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Phase 3, 4 & 5: Solar System (Orbit rings + Sun + Depth-sorted Planets)
      if (!prefersReduced && elapsed >= T_BLAST_END && solarFadeOut > 0.01) {
        const sunForm = easeInOutCubic(Math.min(1, (elapsed - T_BLAST_END) / 1280));
        const sunIntensity = sunForm * solarFadeOut;
        const sunR = baseSunR * (0.28 + 0.72 * sunForm) * (1 + 0.024 * Math.sin(tSec * 3.4));

        const orbitProgress = Math.max(0, Math.min(1, (elapsed - T_SUN_END) / 2300));

        // 1. Subtle hairline elliptical orbital tracks
        if (orbitProgress > 0.01) {
          for (const planet of PLANETS) {
            const pProg = Math.max(0, Math.min(1, (orbitProgress - planet.formDelay * 0.55) / 0.45));
            if (pProg <= 0.01) continue;
            const rx = systemRadius * planet.orbitRatio * easeOutCubic(pProg);
            const ry = rx * ORBIT_TILT;
            ctx.strokeStyle = `rgba(186, 230, 253, ${0.15 * pProg * solarFadeOut})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // 2. Depth-sort planets relative to the Sun (back half behind Sun, front half in front)
        const planetPositions = PLANETS.map((planet) => {
          const formStart = T_SUN_END + planet.formDelay * 1950;
          const pForm = Math.max(0, Math.min(1, (elapsed - formStart) / 860));
          const pEase = easeOutCubic(pForm);
          const angle = planet.startAngle + (tSec - T_SUN_END * 0.001) * planet.speed;
          const rx = systemRadius * planet.orbitRatio * (0.2 + 0.8 * pEase);
          const ry = rx * ORBIT_TILT;
          const px = cx + Math.cos(angle) * rx;
          const py = cy + Math.sin(angle) * ry;
          return {planet, px, py, pEase, depthY: Math.sin(angle)};
        });

        const backPlanets = planetPositions.filter((p) => p.depthY < 0);
        const frontPlanets = planetPositions.filter((p) => p.depthY >= 0);

        for (const item of backPlanets) {
          if (item.pEase <= 0.01) continue;
          drawPlanet(
            item.planet,
            item.px,
            item.py,
            cx,
            cy,
            planetScale * (0.35 + 0.65 * item.pEase) * (0.86 + 0.14 * item.depthY),
            item.pEase * solarFadeOut,
            tSec,
          );
        }

        // Center blazing Sun
        drawCinematicSun(cx, cy, sunR, sunIntensity, tSec);

        for (const item of frontPlanets) {
          if (item.pEase <= 0.01) continue;
          drawPlanet(
            item.planet,
            item.px,
            item.py,
            cx,
            cy,
            planetScale * (0.35 + 0.65 * item.pEase) * (0.94 + 0.12 * item.depthY),
            item.pEase * solarFadeOut,
            tSec,
          );
        }
      }

      ctx.restore();

      // Continuous subtle shooting stars after settling
      if (!prefersReduced && elapsed > T_SETTLED) {
        if (elapsed >= nextShooterAt) {
          nextShooterAt = elapsed + 2400 + Math.random() * 3200;
          shooters.push({
            x: Math.random() * width * 0.82,
            y: Math.random() * height * 0.42,
            vx: 7.4 + Math.random() * 4.2,
            vy: 2.3 + Math.random() * 2.4,
            life: 0,
            maxLife: 38 + Math.random() * 20,
            length: 92 + Math.random() * 54,
          });
        }
        for (let i = shooters.length - 1; i >= 0; i--) {
          const s = shooters[i];
          s.x += s.vx;
          s.y += s.vy;
          s.life += 1;
          const progress = s.life / s.maxLife;
          if (progress >= 1) {
            shooters.splice(i, 1);
            continue;
          }
          const fade = Math.sin(progress * Math.PI);
          const mag = Math.hypot(s.vx, s.vy);
          const tx = s.x - (s.vx / mag) * s.length;
          const ty = s.y - (s.vy / mag) * s.length;
          const sg = ctx.createLinearGradient(tx, ty, s.x, s.y);
          sg.addColorStop(0, 'rgba(186, 230, 253, 0)');
          sg.addColorStop(1, `rgba(255, 255, 255, ${0.88 * fade})`);
          ctx.strokeStyle = sg;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [replayKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full select-none"
    />
  );
};
