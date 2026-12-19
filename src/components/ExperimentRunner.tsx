import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Pause, Play, RotateCcw, SkipForward, TriangleAlert } from 'lucide-react';
import {
  EngineState,
  createEngineState,
  seriesForOutput,
  setEngineInput,
  stepEngine,
} from '../core/creator/engine';
import type { ExperimentDef, OutputBlock, VariableDef } from '../core/creator/types';
import { LineChart, type ChartSeries } from './LineChart';
import { formatNumber } from '../core/format';
import { SliderRow } from './ui';

const SERIES_COLORS = ['#5b8def', '#f5a524', '#30c27a', '#f472b6', '#a78bfa', '#38bdf8'];

interface RunnerProps {
  def: ExperimentDef;
  testId?: string;
  onFirstRun?: () => void;
  dense?: boolean;
}

function initialStateFor(def: ExperimentDef): EngineState {
  const state = createEngineState(def);
  return def.settings.autoPlay ? { ...state, status: 'running' } : state;
}

function downsample(points: { x: number; y: number }[], max = 320): { x: number; y: number }[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]);
  return out;
}

function OutputView({ block, engine }: { block: OutputBlock; engine: EngineState }) {
  const vars = engine.def.variables;
  const labelOf = (id: string) => vars.find((v) => v.id === id)?.label ?? id;
  const unitOf = (id: string) => vars.find((v) => v.id === id)?.unit ?? '';
  if (block.display === 'readout') {
    return (
      <div className="runner-readout">
        {block.sources.map((id, i) => {
          const series = seriesForOutput(engine, id);
          const value = series.length ? series[series.length - 1] : 0;
          return (
            <div key={id} className="runner-metric" style={{ ['--metric-color' as string]: SERIES_COLORS[i % SERIES_COLORS.length] }}>
              <span><i />{labelOf(id)}</span>
              <b>{formatNumber(value, 6)}<small>{unitOf(id)}</small></b>
            </div>
          );
        })}
      </div>
    );
  }
  const series: ChartSeries[] = block.sources.map((id, i) => ({
    label: labelOf(id),
    color: SERIES_COLORS[i % SERIES_COLORS.length],
    points: downsample(seriesForOutput(engine, id).map((y, x) => ({ x, y }))),
    width: 2.3,
  }));
  return (
    <div className="runner-chart">
      <div className="runner-chart-title">{block.title}</div>
      <LineChart series={series} yDomain="auto" xLabel="步数" compact testId={`runner-output-${block.id}`} emptyMessage="运行实验后显示输出曲线" />
    </div>
  );
}

export function ExperimentRunner({ def, testId = 'runner', onFirstRun, dense = false }: RunnerProps) {
  const [engine, setEngine] = useState<EngineState>(() => initialStateFor(def));
  const [stale, setStale] = useState(false);
  const defKey = useMemo(() => JSON.stringify(def), [def]);
  const prevKeyRef = useRef(defKey);
  const firstRunRef = useRef(false);
  const engineRef = useRef(engine);
  engineRef.current = engine;

  // When the definition changes (editor preview), reset if not running; otherwise mark stale.
  useEffect(() => {
    if (prevKeyRef.current === defKey) return;
    prevKeyRef.current = defKey;
    if (engineRef.current.status === 'running') {
      setStale(true);
    } else {
      setStale(false);
      setEngine(initialStateFor(def));
    }
    firstRunRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defKey]);

  useEffect(() => {
    if (engine.status !== 'running') return;
    const tickMs = Math.max(60, engine.def.settings.tickMs);
    const timer = window.setInterval(() => {
      setEngine((prev) => (prev.status === 'running' ? stepEngine(prev) : prev));
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [engine.status, engine.def.settings.tickMs]);

  const notifyFirstRun = useCallback(() => {
    if (!firstRunRef.current) {
      firstRunRef.current = true;
      onFirstRun?.();
    }
  }, [onFirstRun]);

  const start = () => {
    notifyFirstRun();
    setEngine((prev) => {
      if (prev.status === 'finished' || prev.status === 'error') {
        return { ...createEngineState(prev.def), status: 'running' };
      }
      return { ...prev, status: 'running' };
    });
    setStale(false);
  };

  const pause = () => setEngine((prev) => (prev.status === 'running' ? { ...prev, status: 'paused' } : prev));
  const reset = () => {
    setEngine(createEngineState(engine.def));
    setStale(false);
    firstRunRef.current = false;
  };
  const stepOnce = () => {
    setEngine((prev) => {
      if (prev.status === 'finished' || prev.status === 'error') return prev;
      const next = stepEngine({ ...prev, status: prev.status === 'idle' ? 'running' : prev.status });
      return next;
    });
  };

  const inputs = engine.def.variables.filter((v) => v.kind === 'number' && v.role === 'input');
  const outputs = engine.def.blocks.filter((b): b is OutputBlock => b.type === 'output');
  const stateVars: VariableDef[] = engine.def.variables.filter((v) => v.kind === 'number');
  const eventList = engine.events.slice(-5).reverse();

  const statusLabel: Record<EngineState['status'], string> = {
    idle: '待运行',
    running: '运行中',
    paused: '已暂停',
    finished: '已完成',
    error: '运行错误',
  };

  return (
    <div className={`runner ${dense ? 'runner-dense' : ''}`} data-testid={testId}>
      <div className="runner-toolbar">
        <div className="runner-status">
          <span className={`status-dot status-${engine.status}`} />
          <b data-testid={`${testId}-status`}>{statusLabel[engine.status]}</b>
          <span className="runner-tick">第 {engine.tick} / {engine.def.settings.maxTicks} 步</span>
        </div>
        <div className="runner-buttons">
          {engine.status === 'running' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={pause} data-testid={`${testId}-pause`}>
              <Pause size={14} /> 暂停
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={start}
              disabled={engine.status === 'error'}
              data-testid={`${testId}-run`}
            >
              <Play size={14} /> {engine.status === 'paused' ? '继续' : engine.status === 'finished' ? '重新运行' : '运行'}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={stepOnce} disabled={engine.status === 'running' || engine.status === 'error' || engine.status === 'finished'} data-testid={`${testId}-step`}>
            <SkipForward size={14} /> 单步
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset} data-testid={`${testId}-reset`}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
      </div>

      {stale && (
        <div className="inline-warn">
          <TriangleAlert size={15} /> 配置已修改。点击“重置”后，预览将切换到最新配置。
        </div>
      )}
      {engine.error && (
        <div className="inline-error runner-error" role="alert" data-testid={`${testId}-error`}>
          <TriangleAlert size={15} /> {engine.error}。请修正表达式或参数范围后重置运行。
        </div>
      )}

      {inputs.length > 0 && (
        <div className="runner-inputs">
          <div className="runner-section-label"><Activity size={14} /> 实时输入（运行中也可调整）</div>
          <div className="runner-input-grid">
            {inputs.map((v) => (
              <SliderRow
                key={v.id}
                label={v.label}
                value={engine.vars[v.id] ?? v.initial}
                min={v.min}
                max={v.max}
                step={v.step}
                unit={v.unit}
                onChange={(value) => setEngine((prev) => setEngineInput(prev, v.id, value))}
                testId={`${testId}-input-${v.id}`}
                disabled={engine.status === 'error'}
              />
            ))}
          </div>
        </div>
      )}

      <div className="runner-outputs">
        {outputs.length === 0 && <p className="fine-print">这个实验还没有输出模块。运行后可在下方查看变量读数。</p>}
        {outputs.map((b) => (
          <OutputView key={b.id} block={b} engine={engine} />
        ))}
      </div>

      {outputs.length === 0 && stateVars.length > 0 && (
        <div className="runner-readout">
          {stateVars.map((v, i) => (
            <div key={v.id} className="runner-metric" style={{ ['--metric-color' as string]: SERIES_COLORS[i % SERIES_COLORS.length] }}>
              <span><i />{v.label}</span>
              <b>{formatNumber(engine.vars[v.id] ?? v.initial, 6)}<small>{v.unit}</small></b>
            </div>
          ))}
        </div>
      )}

      <div className="runner-bottom">
        <div className="runner-vars">
          {stateVars.slice(0, 8).map((v) => (
            <span key={v.id} className="var-chip">
              {v.label} <b>{formatNumber(engine.vars[v.id] ?? v.initial, 5)}</b>{v.unit}
            </span>
          ))}
        </div>
        {eventList.length > 0 && (
          <div className="runner-events" data-testid={`${testId}-events`}>
            {eventList.map((ev, i) => (
              <div key={`${ev.tick}-${ev.blockId}-${i}`} className="runner-event">
                <span>第 {ev.tick} 步</span>
                <p>{ev.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
