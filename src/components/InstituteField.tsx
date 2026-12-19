import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { LABS } from '../core/labs';

interface RouteMeta {
  accent: string;
  labIndex: number | null;
  overview: boolean;
  intensity: number;
}

function routeMeta(pathname: string): RouteMeta {
  const labMatch = pathname.match(/^\/lab\/(\w+)/);
  if (labMatch) {
    const idx = LABS.findIndex((l) => l.id === labMatch[1]);
    if (idx >= 0) return { accent: LABS[idx].accent, labIndex: idx, overview: false, intensity: 0.7 };
  }
  if (pathname.startsWith('/story')) return { accent: '#b49bff', labIndex: null, overview: false, intensity: 0.6 };
  if (pathname.startsWith('/gallery')) return { accent: '#5eead4', labIndex: null, overview: false, intensity: 0.55 };
  if (pathname.startsWith('/profile')) return { accent: '#f5a3c7', labIndex: null, overview: false, intensity: 0.55 };
  if (pathname.startsWith('/admin')) return { accent: '#f5a524', labIndex: null, overview: false, intensity: 0.5 };
  if (pathname.startsWith('/play')) return { accent: '#7cc4ff', labIndex: null, overview: false, intensity: 0.5 };
  return { accent: '#78b7ff', labIndex: null, overview: true, intensity: 1 };
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [120, 183, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The living institute ring behind every room. It is drawn on a fixed canvas so it never
 * blocks interaction. On the lobby it is a wide orbital halo; inside a lab the camera
 * swings toward that lab's gate and the gate burns in the lab's accent colour.
 */
export default function InstituteField({ reduceMotion }: { reduceMotion: boolean }) {
  const { pathname } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const meta = routeMeta(pathname);
    const reduced = reduceMotion || document.documentElement.dataset.reduceMotion === 'true';
    const rand = mulberry(7409);
    const stars = Array.from({ length: 130 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.4 + rand() * 1.3,
      a: 0.15 + rand() * 0.55,
      tw: rand() * Math.PI * 2,
    }));
    const pulse = mulberry(971);

    let dpr = 1;
    let w = 1;
    let h = 1;
    let raf = 0;
    let time = 0;
    let warp = 0;
    let last = performance.now();
    let accentCurrent = hexToRgb(meta.accent);
    const accentTarget = hexToRgb(meta.accent);
    const angleTarget = meta.labIndex != null ? -(meta.labIndex * Math.PI) / 3 : 0;
    if (angleRef.current == null) angleRef.current = angleTarget;
    let angle = angleRef.current;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    const rgba = (rgb: [number, number, number], a: number) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;

    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const light = theme === 'light';
      const mobile = w < 760;
      const cx = (mobile ? 0.5 : meta.overview ? 0.745 : 0.82) * w + pointer.x;
      const cy = (mobile ? (meta.overview ? 0.2 : 0.12) : meta.overview ? 0.455 : 0.25) * h + pointer.y;
      const baseR = Math.min(w, h) * (mobile ? 0.27 : 0.285);
      const rx = baseR * 1.24;
      const ry = baseR * 0.62;
      const k = meta.intensity;
      const pulseBeat = 0.5 + 0.5 * Math.sin(t * 0.9);

      // soft ambient wash
      const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.72);
      wash.addColorStop(0, rgba(accentCurrent, light ? 0.09 * k : 0.14 * k));
      wash.addColorStop(0.45, rgba(accentCurrent, light ? 0.03 * k : 0.05 * k));
      wash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);

      // star dust / paper noise
      for (const s of stars) {
        const sx = s.x * w + pointer.x * 0.6;
        const sy = s.y * h + pointer.y * 0.6;
        const flicker = 0.6 + 0.4 * Math.sin(t * 0.45 + s.tw);
        ctx.beginPath();
        ctx.fillStyle = light
          ? `rgba(40, 62, 110, ${s.a * 0.16 * k})`
          : `rgba(${210 + ((s.x * 40) | 0)}, 228, 255, ${s.a * flicker * (0.55 + k * 0.45)})`;
        ctx.arc(sx, sy, s.r * (light ? 0.8 : 1), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(cx, cy);

      const rot = t * (meta.overview ? 0.045 : 0.02) + angle;
      const tilt = -0.26 + Math.sin(t * 0.06) * 0.035;

      // orbital gyroscope rings
      const ringLayers = [
        { f: 1.42, a: 0.1, dash: [1, 9], lw: 1 },
        { f: 1.18, a: 0.16, dash: [], lw: 1.2 },
        { f: 0.94, a: 0.26, dash: [2, 7], lw: 1.3 },
        { f: 0.68, a: 0.18, dash: [], lw: 1 },
      ];
      for (const ring of ringLayers) {
        ctx.save();
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.setLineDash(ring.dash);
        ctx.strokeStyle = rgba(accentCurrent, ring.a * (light ? 0.75 : 1) * k);
        ctx.lineWidth = ring.lw;
        ctx.ellipse(0, 0, rx * ring.f, ry * ring.f, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // crossed elliptical orbit for depth
      ctx.save();
      ctx.rotate(tilt + 0.9);
      ctx.beginPath();
      ctx.strokeStyle = rgba(accentCurrent, (light ? 0.1 : 0.13) * k);
      ctx.lineWidth = 1;
      ctx.ellipse(0, 0, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // gate nodes on the ring (only outside the lobby, where the DOM orbit takes over)
      if (!meta.overview) {
        for (let i = 0; i < LABS.length; i += 1) {
          const lab = LABS[i];
          const theta = -Math.PI / 2 + (i * Math.PI) / 3 + rot;
          const nx = Math.cos(theta) * rx * 0.94;
          const ny = Math.sin(theta) * ry * 0.94;
          const depth = (Math.sin(theta) + 1) / 2;
          const active = meta.labIndex === i;
          const rgb = hexToRgb(lab.accent);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(nx, ny);
          ctx.strokeStyle = rgba(active ? rgb : accentCurrent, active ? 0.36 : 0.07);
          ctx.lineWidth = active ? 1.4 : 0.8;
          ctx.stroke();

          const radius = active ? 8 + pulseBeat * 2.2 : 3.2 + depth * 2.2;
          if (active) {
            const halo = ctx.createRadialGradient(nx, ny, 0, nx, ny, radius * 5.5);
            halo.addColorStop(0, rgba(rgb, 0.55));
            halo.addColorStop(1, rgba(rgb, 0));
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(nx, ny, radius * 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.strokeStyle = rgba(rgb, 0.45);
            ctx.lineWidth = 1;
            ctx.arc(nx, ny, radius * (2.2 + pulseBeat * 0.9), 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.fillStyle = rgba(active ? rgb : accentCurrent, active ? 0.95 : 0.22 + depth * 0.25);
          ctx.arc(nx, ny, radius, 0, Math.PI * 2);
          ctx.fill();
          if (active) {
            ctx.font = '600 10px "Cascadia Code", ui-monospace, monospace';
            ctx.fillStyle = rgba(rgb, 0.8);
            ctx.textAlign = 'center';
            ctx.fillText(lab.number, nx, ny - radius * 2.4);
          }
        }
      }

      // tick marks around the main ring
      const ticks = 72;
      for (let i = 0; i < ticks; i += 1) {
        const a = (i / ticks) * Math.PI * 2 + rot * 0.35;
        const tx1 = Math.cos(a) * rx * 1.045;
        const ty1 = Math.sin(a) * ry * 1.045;
        const tx2 = Math.cos(a) * rx * 1.075;
        const ty2 = Math.sin(a) * ry * 1.075;
        ctx.beginPath();
        ctx.moveTo(tx1, ty1);
        ctx.lineTo(tx2, ty2);
        ctx.strokeStyle = rgba(accentCurrent, (i % 6 === 0 ? 0.3 : 0.1) * (light ? 0.7 : 1));
        ctx.lineWidth = i % 6 === 0 ? 1.1 : 0.7;
        ctx.stroke();
      }

      // IDEA singularity / event horizon
      const coreR = baseR * (meta.overview ? 0.235 : 0.17);
      const halo = ctx.createRadialGradient(0, 0, coreR * 0.4, 0, 0, coreR * 5.2);
      halo.addColorStop(0, rgba(accentCurrent, light ? 0.22 : 0.34));
      halo.addColorStop(0.35, rgba(accentCurrent, light ? 0.07 : 0.12));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 5.2, 0, Math.PI * 2);
      ctx.fill();

      // tilted accretion lens
      ctx.save();
      ctx.rotate(-0.24 + Math.sin(t * 0.12) * 0.03);
      ctx.beginPath();
      ctx.ellipse(0, 0, coreR * 1.95, coreR * 0.46, 0, 0, Math.PI * 2);
      const lensGrad = ctx.createLinearGradient(-coreR * 2, 0, coreR * 2, 0);
      lensGrad.addColorStop(0, rgba(accentCurrent, 0.05));
      lensGrad.addColorStop(0.35, rgba(accentCurrent, 0.55));
      lensGrad.addColorStop(0.55, light ? 'rgba(255,255,255,0.95)' : 'rgba(240,248,255,0.92)');
      lensGrad.addColorStop(0.72, rgba(accentCurrent, 0.5));
      lensGrad.addColorStop(1, rgba(accentCurrent, 0.05));
      ctx.strokeStyle = lensGrad;
      ctx.lineWidth = Math.max(1.6, coreR * 0.055);
      ctx.shadowColor = rgba(accentCurrent, 0.9);
      ctx.shadowBlur = light ? 6 : 22;
      ctx.stroke();
      ctx.restore();

      // photon ring arcs (top and bottom lensing)
      ctx.save();
      ctx.shadowColor = rgba(accentCurrent, 0.9);
      ctx.shadowBlur = light ? 4 : 16;
      ctx.strokeStyle = rgba(accentCurrent, light ? 0.9 : 0.95);
      ctx.lineWidth = Math.max(1.4, coreR * 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, coreR, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.stroke();
      ctx.strokeStyle = rgba(accentCurrent, 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, coreR, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
      ctx.restore();

      // dark event horizon disc
      const disc = ctx.createRadialGradient(-coreR * 0.25, -coreR * 0.3, coreR * 0.1, 0, 0, coreR);
      if (light) {
        disc.addColorStop(0, '#ffffff');
        disc.addColorStop(0.7, '#eef3ff');
        disc.addColorStop(1, '#c7d7f5');
      } else {
        disc.addColorStop(0, '#0a1220');
        disc.addColorStop(0.55, '#04070d');
        disc.addColorStop(1, '#010204');
      }
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.94, 0, Math.PI * 2);
      ctx.fillStyle = disc;
      ctx.fill();
      ctx.strokeStyle = rgba(accentCurrent, light ? 0.35 : 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();

      // warp streaks radiating from the core
      if (warp > 0.015) {
        const reach = Math.max(w, h) * 0.95;
        const count = 56;
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * Math.PI * 2 + (pulse() - 0.5) * 0.22;
          const seed = pulse();
          const inner = coreR * (1.4 + seed * 0.8) + (1 - warp) * reach * 0.28;
          const len = (0.14 + pulse() * 0.5) * reach * warp;
          const x1 = Math.cos(a) * inner;
          const y1 = Math.sin(a) * inner;
          const x2 = Math.cos(a) * (inner + len);
          const y2 = Math.sin(a) * (inner + len);
          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          grad.addColorStop(0, rgba(accentCurrent, 0));
          grad.addColorStop(0.5, rgba(accentCurrent, 0.5 * warp));
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 0.7 + seed * 1.8;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 7);
        flash.addColorStop(0, rgba(accentCurrent, 0.32 * warp));
        flash.addColorStop(0.3, rgba(accentCurrent, 0.12 * warp));
        flash.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(0, 0, coreR * 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      time += dt;
      warp = Math.max(0, warp - dt * 1.9);
      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 5));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 5));
      angle += (angleTarget - angle) * (1 - Math.exp(-dt * 5.2));
      angleRef.current = angle;
      for (let c = 0; c < 3; c += 1) accentCurrent[c] += (accentTarget[c] - accentCurrent[c]) * (1 - Math.exp(-dt * 6));
      draw(time);
      raf = requestAnimationFrame(step);
    };

    const redraw = () => draw(reduced ? 0 : time);

    const onResize = () => {
      resize();
      if (reduced) draw(0);
    };
    const onPointer = (e: PointerEvent) => {
      if (reduced) return;
      pointer.tx = (e.clientX / Math.max(1, w) - 0.5) * 18;
      pointer.ty = (e.clientY / Math.max(1, h) - 0.5) * 12;
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduced) {
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(step);
      }
    };
    const themeObserver = new MutationObserver(() => {
      theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      if (reduced) draw(0);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    resize();
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    if (reduced) {
      draw(0);
    } else {
      warp = angleRef.current === angleTarget && time === 0 ? 1 : 0.85;
      last = performance.now();
      raf = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      themeObserver.disconnect();
      void redraw;
    };
  }, [pathname, reduceMotion]);

  return <canvas ref={canvasRef} className="institute-field" aria-hidden="true" data-testid="institute-field" />;
}
