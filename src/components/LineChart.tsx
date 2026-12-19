import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartSeries {
  label: string;
  color: string;
  points: ChartPoint[];
  dashed?: boolean;
  width?: number;
}

interface Marker {
  x: number;
  y: number;
  color: string;
  label?: string;
}

interface LineChartProps {
  series: ChartSeries[];
  height?: number;
  xDomain?: [number, number];
  yDomain?: [number, number] | 'auto';
  xLabel?: string;
  yLabel?: string;
  markers?: Marker[];
  legend?: boolean;
  testId?: string;
  formatX?: (n: number) => string;
  formatY?: (n: number) => string;
  compact?: boolean;
  emptyMessage?: string;
}

const VB_W = 720;
const VB_H = 340;

function formatTick(n: number, span: number): string {
  if (!Number.isFinite(n)) return '';
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e5 || abs < 1e-3)) return n.toExponential(1);
  const step = span / 5;
  const digits = step >= 10 ? 0 : step >= 1 ? 1 : step >= 0.1 ? 2 : step >= 0.01 ? 3 : 4;
  return String(Number(n.toFixed(digits)));
}

function nearestPoint(points: ChartPoint[], targetX: number): ChartPoint | null {
  if (!points.length) return null;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].x < targetX) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  if (!Number.isFinite(a.y)) return Number.isFinite(b.y) ? b : null;
  if (!Number.isFinite(b.y)) return a;
  return Math.abs(a.x - targetX) <= Math.abs(b.x - targetX) ? a : b;
}

export function LineChart({
  series,
  height = 320,
  xDomain,
  yDomain = 'auto',
  xLabel,
  yLabel,
  markers = [],
  legend = true,
  testId,
  formatX,
  formatY,
  compact = false,
  emptyMessage = '暂无可绘制的数据',
}: LineChartProps) {
  const rawId = useId();
  const clipId = `clip-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ px: number; clientRatio: number } | null>(null);

  const m = compact ? { l: 46, r: 12, t: 12, b: 30 } : { l: 54, r: 18, t: 18, b: 40 };
  const plotW = VB_W - m.l - m.r;
  const plotH = VB_H - m.t - m.b;

  const domains = useMemo(() => {
    const finite = series.flatMap((s) => s.points).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    let xMin = xDomain?.[0] ?? (finite.length ? Math.min(...finite.map((p) => p.x)) : 0);
    let xMax = xDomain?.[1] ?? (finite.length ? Math.max(...finite.map((p) => p.x)) : 1);
    if (xMin === xMax) {
      xMin -= 1;
      xMax += 1;
    }
    let yMin: number;
    let yMax: number;
    if (Array.isArray(yDomain)) {
      [yMin, yMax] = yDomain;
    } else {
      const inX = finite.filter((p) => p.x >= xMin && p.x <= xMax).map((p) => p.y);
      if (!inX.length) {
        yMin = -1;
        yMax = 1;
      } else {
        yMin = Math.min(...inX);
        yMax = Math.max(...inX);
        if (yMin === yMax) {
          yMin -= 1;
          yMax += 1;
        }
        const pad = (yMax - yMin) * 0.08;
        yMin -= pad;
        yMax += pad;
      }
    }
    if (yMin === yMax) {
      yMin -= 1;
      yMax += 1;
    }
    return { xMin, xMax, yMin, yMax };
  }, [series, xDomain, yDomain]);

  const { xMin, xMax, yMin, yMax } = domains;
  const sx = (x: number) => m.l + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = (y: number) => m.t + (1 - (y - yMin) / (yMax - yMin)) * plotH;
  const xToData = (svgX: number) => xMin + ((svgX - m.l) / plotW) * (xMax - xMin);

  const paths = useMemo(
    () =>
      series.map((s) => {
        let d = '';
        let pen = false;
        for (const p of s.points) {
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
            pen = false;
            continue;
          }
          // Jump guard for vertical asymptotes in sampled functions.
          if (Math.abs(p.y) > 1e8) {
            pen = false;
            continue;
          }
          const X = sx(p.x);
          const Y = sy(p.y);
          d += `${pen ? 'L' : 'M'}${X.toFixed(2)} ${Y.toFixed(2)} `;
          pen = true;
        }
        return d.trim();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, xMin, xMax, yMin, yMax],
  );

  const hasData = series.some((s) => s.points.some((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const xTickVals = Array.from({ length: 6 }, (_, i) => xMin + ((xMax - xMin) * i) / 5);
  const yTickVals = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const svgX = ratio * VB_W;
    if (svgX < m.l || svgX > VB_W - m.r) {
      setHover(null);
      return;
    }
    setHover({ px: sx(xToData(svgX)), clientRatio: ratio });
  };

  const hoverLines = useMemo(() => {
    if (!hover) return [];
    const dataX = xToData(hover.px);
    return series
      .map((s) => {
        const p = nearestPoint(s.points, dataX);
        if (!p || !Number.isFinite(p.y)) return null;
        return { label: s.label, color: s.color, x: p.x, y: p.y, py: sy(p.y) };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover, series, xMin, xMax, yMin, yMax]);

  const fx = formatX ?? ((n: number) => formatTick(n, xMax - xMin));
  const fy = formatY ?? ((n: number) => formatTick(n, yMax - yMin));

  return (
    <div className="line-chart" data-testid={testId}>
      {legend && series.length > 0 && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.label} className="legend-item">
              <i style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <div
        className="chart-wrap"
        ref={wrapRef}
        style={{ aspectRatio: `${VB_W} / ${VB_H}` }}
        data-height={height}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setHover(null);
        }}
        onPointerCancel={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label={`${yLabel ?? '数值'}随${xLabel ?? '横轴'}变化图`}>
          <defs>
            <clipPath id={clipId}>
              <rect x={m.l} y={m.t} width={plotW} height={plotH} />
            </clipPath>
          </defs>
          {/* plot field */}
          <rect x={m.l} y={m.t} width={plotW} height={plotH} rx="8" className="chart-field" />
          {/* grid */}
          {yTickVals.map((v, i) => (
            <g key={`y${i}`}>
              <line x1={m.l} x2={m.l + plotW} y1={sy(v)} y2={sy(v)} className="chart-grid" />
              <text x={m.l - 8} y={sy(v) + 4} textAnchor="end" className="chart-tick">
                {fy(v)}
              </text>
            </g>
          ))}
          {xTickVals.map((v, i) => (
            <g key={`x${i}`}>
              <line x1={sx(v)} x2={sx(v)} y1={m.t} y2={m.t + plotH} className="chart-grid" />
              <text x={sx(v)} y={m.t + plotH + 19} textAnchor="middle" className="chart-tick">
                {fx(v)}
              </text>
            </g>
          ))}
          {/* zero axes */}
          {yMin < 0 && yMax > 0 && <line x1={m.l} x2={m.l + plotW} y1={sy(0)} y2={sy(0)} className="chart-axis" />}
          {xMin < 0 && xMax > 0 && <line x1={sx(0)} x2={sx(0)} y1={m.t} y2={m.t + plotH} className="chart-axis" />}
          <g clipPath={`url(#${clipId})`}>
            {paths.map((d, i) =>
              d ? (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={series[i].color}
                  strokeWidth={series[i].width ?? 2.4}
                  strokeDasharray={series[i].dashed ? '6 5' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}
            {markers.map((mk, i) => (
              <g key={`mk${i}`}>
                <circle cx={sx(mk.x)} cy={sy(mk.y)} r="5" fill={mk.color} stroke="var(--surface-solid)" strokeWidth="2" />
                {mk.label && (
                  <text x={sx(mk.x) + 8} y={sy(mk.y) - 8} className="chart-marker-label">
                    {mk.label}
                  </text>
                )}
              </g>
            ))}
            {hover && (
              <>
                <line x1={hover.px} x2={hover.px} y1={m.t} y2={m.t + plotH} className="chart-crosshair" />
                {hoverLines.map((h, i) => (
                  <circle key={i} cx={hover.px} cy={h.py} r="4.5" fill={h.color} stroke="var(--surface-solid)" strokeWidth="2" />
                ))}
              </>
            )}
          </g>
          {xLabel && (
            <text x={m.l + plotW / 2} y={VB_H - 4} textAnchor="middle" className="chart-axis-label">
              {xLabel}
            </text>
          )}
          {yLabel && (
            <text x={13} y={m.t + plotH / 2} textAnchor="middle" className="chart-axis-label" transform={`rotate(-90 13 ${m.t + plotH / 2})`}>
              {yLabel}
            </text>
          )}
          {!hasData && (
            <text x={m.l + plotW / 2} y={m.t + plotH / 2} textAnchor="middle" className="chart-empty">
              {emptyMessage}
            </text>
          )}
        </svg>
        {hover && hoverLines.length > 0 && (
          <div
            className={`chart-tooltip ${hover.clientRatio > 0.55 ? 'flip' : ''}`}
            style={{
              left: `${Math.min(84, Math.max(2, hover.clientRatio * 100 + 2))}%`,
            }}
          >
            <div className="tt-x">{xLabel ?? 'x'} = {Number(xToData(hover.px).toPrecision(6))}</div>
            {hoverLines.map((h, i) => (
              <div key={i} className="tt-row">
                <i style={{ background: h.color }} />
                <span>{h.label}</span>
                <b>{Number(h.y.toPrecision(7))}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
