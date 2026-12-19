import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { bifurcationPoints } from '../core/math/experiments';

interface Props {
  rMin: number;
  rMax: number;
  rValue: number;
  onPick: (r: number) => void;
  accent?: string;
}

const PAD = { l: 46, r: 14, t: 14, b: 34 };
const HEIGHT = 360;

export function BifurcationCanvas({ rMin, rMax, rValue, onPick, accent = '#5b8def' }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const widthRef = useRef(720);
  const points = useMemo(() => bifurcationPoints(rMin, rMax, 780, 200, 90), [rMin, rMax]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const draw = () => {
      const width = Math.max(280, Math.round(wrap.clientWidth));
      widthRef.current = width;
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${HEIGHT}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, HEIGHT);
      const styles = getComputedStyle(document.documentElement);
      const textColor = styles.getPropertyValue('--muted').trim() || '#7b8798';
      const gridColor = styles.getPropertyValue('--line').trim() || 'rgba(127,127,127,0.16)';
      const fieldColor = styles.getPropertyValue('--chart-field').trim() || 'rgba(127,127,127,0.06)';
      const plotW = width - PAD.l - PAD.r;
      const plotH = HEIGHT - PAD.t - PAD.b;
      const sx = (r: number) => PAD.l + ((r - rMin) / (rMax - rMin)) * plotW;
      const sy = (x: number) => PAD.t + (1 - x) * plotH;

      ctx.fillStyle = fieldColor;
      ctx.beginPath();
      ctx.roundRect(PAD.l, PAD.t, plotW, plotH, 8);
      ctx.fill();

      ctx.lineWidth = 1;
      ctx.font = '11px ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.fillStyle = textColor;
      ctx.strokeStyle = gridColor;
      for (let i = 0; i <= 5; i++) {
        const r = rMin + ((rMax - rMin) * i) / 5;
        const x = sx(r);
        ctx.beginPath();
        ctx.moveTo(x, PAD.t);
        ctx.lineTo(x, PAD.t + plotH);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillText(r.toFixed(1), x, HEIGHT - 12);
      }
      for (let i = 0; i <= 4; i++) {
        const v = i / 4;
        const y = sy(v);
        ctx.beginPath();
        ctx.moveTo(PAD.l, y);
        ctx.lineTo(PAD.l + plotW, y);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.fillText(v.toFixed(2), PAD.l - 7, y + 4);
      }

      // Bifurcation points
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.62;
      for (const p of points) {
        const px = sx(p.r);
        const py = sy(p.x);
        if (py < PAD.t - 1 || py > PAD.t + plotH + 1) continue;
        ctx.fillRect(px, py, 1.35, 1.35);
      }
      ctx.globalAlpha = 1;

      // Current r marker
      const cx = sx(rValue);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.7;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, PAD.t);
      ctx.lineTo(cx, PAD.t + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = textColor;
      ctx.textAlign = cx > PAD.l + plotW * 0.78 ? 'right' : 'left';
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.fillText(`r = ${rValue.toFixed(3)}`, cx + (cx > PAD.l + plotW * 0.78 ? -6 : 6), PAD.t + 14);

      ctx.textAlign = 'center';
      ctx.fillText('参数 r', PAD.l + plotW / 2, HEIGHT - 1);
      ctx.save();
      ctx.translate(11, PAD.t + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('吸引子 x', 0, 0);
      ctx.restore();
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    const onTheme = () => draw();
    const observer = new MutationObserver(onTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      ro.disconnect();
      observer.disconnect();
    };
  }, [points, rValue, rMin, rMax, accent]);

  const pickFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const padL = (PAD.l / Math.max(1, widthRef.current)) * 100;
    const padR = (PAD.r / Math.max(1, widthRef.current)) * 100;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(padL, Math.min(100 - padR, pct));
    const ratio = (clamped - padL) / (100 - padL - padR);
    const r = rMin + ratio * (rMax - rMin);
    onPick(Math.round(r * 1000) / 1000);
  };

  return (
    <div className="bifurcation-wrap">
      <div
        ref={wrapRef}
        className="bifurcation-canvas"
        data-testid="bifurcation-canvas"
        role="slider"
        tabIndex={0}
        aria-label="分岔图：左右方向键调整参数 r，也可直接点击或拖动选择"
        aria-valuemin={rMin}
        aria-valuemax={rMax}
        aria-valuenow={rValue}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickFromEvent(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') pickFromEvent(e);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.05 : 0.005;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            onPick(Math.min(rMax, Math.round((rValue + step) * 1000) / 1000));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            onPick(Math.max(rMin, Math.round((rValue - step) * 1000) / 1000));
          }
        }}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <p className="fine-print">点击、拖动或用方向键在分岔图上选择 r。每个点来自 200 次预热后的 90 次迭代；密集区域表示系统在那里访问许多不同的取值。</p>
    </div>
  );
}
