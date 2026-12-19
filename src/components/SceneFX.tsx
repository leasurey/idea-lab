import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { subscribeSceneFx, type SceneFxPayload } from '../core/scenefx';

function motionReduced(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement.dataset.reduceMotion === 'true') return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Titanfall-style "dive" card: a short burst of streaks, aperture rings and a destination title.
 * It never blocks clicks or keyboard input and is skipped entirely for reduced-motion users.
 */
export default function SceneFX() {
  const [fx, setFx] = useState<SceneFxPayload | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeSceneFx((next) => {
      if (motionReduced()) return;
      setFx(next);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setFx(null);
        timerRef.current = null;
      }, next.duration ?? 900);
    });
    return () => {
      unsubscribe();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!fx) return null;
  const duration = fx.duration ?? 900;
  return (
    <div
      key={fx.id}
      className={`scene-fx scene-fx-${fx.tone ?? 'dive'}`}
      style={{ ['--fx-accent' as string]: fx.accent ?? '#6aa6ff', ['--fx-dur' as string]: `${duration}ms` } as CSSProperties}
      aria-hidden="true"
      data-testid="scene-fx"
      data-tone={fx.tone ?? 'dive'}
    >
      <div className="scene-fx-streaks" />
      <div className="scene-fx-grid" />
      <div className="scene-fx-aperture">
        <span />
        <span />
        <span />
      </div>
      <div className="scene-fx-card">
        <span className="scene-fx-eyebrow">{fx.eyebrow}</span>
        <strong>{fx.title}</strong>
        {fx.sub && <p>{fx.sub}</p>}
        <i className="scene-fx-bar" />
      </div>
      <div className="scene-fx-vignette" />
    </div>
  );
}
