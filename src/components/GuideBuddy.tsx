import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, HeartHandshake, X } from 'lucide-react';
import { useGame } from '../core/store';
import { nextGuideStep } from '../core/guide';
import { sfx } from '../core/audio';

/**
 * A "help me, I don't know where to click" helper. The button lives in the top bar on every page
 * and the open panel gives exactly one plain-language next step with a deep link.
 */
export default function GuideBuddy() {
  const { state } = useGame();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const step = useMemo(() => nextGuideStep(state), [state]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('idea-open-guide', onOpen);
    return () => window.removeEventListener('idea-open-guide', onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Close the panel after navigating, unless the player only changed the step by doing something.
  useEffect(() => {
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  const go = (to: string) => {
    sfx('select');
    setOpen(false);
    navigate(to);
  };

  return (
    <>
      <button
        type="button"
        className={`guide-trigger ${open ? 'active' : ''}`}
        onClick={() => {
          sfx('tap');
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-controls="guide-panel"
        data-testid="guide-buddy"
        title="不知道点哪里？点这里，一步一步教你"
      >
        <Bot size={17} />
        <span className="guide-trigger-text">不会点？</span>
        <span className="guide-trigger-short">帮我</span>
      </button>

      {open && (
        <div id="guide-panel" ref={panelRef} className="guide-panel" role="dialog" aria-modal="false" aria-label="研究助手：下一步做什么" data-testid="guide-panel">
          <div className="guide-panel-head">
            <div className="guide-avatar" aria-hidden="true">
              <Bot size={18} />
            </div>
            <div>
              <span className="eyebrow">研究助手 · 一步一步来</span>
              <strong>不知道点哪里？照着做就行</strong>
            </div>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="关闭助手" data-testid="guide-close">
              <X size={16} />
            </button>
          </div>

          <div className="guide-step" key={step.key}>
            <span className="guide-badge">{step.badge}</span>
            <h3>{step.title}</h3>
            <ol className="guide-plain">
              {step.plain.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </div>

          <div className="guide-actions">
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => go(step.to)} data-testid="guide-go">
              {step.actionLabel} <ArrowRight size={17} />
            </button>
            {step.secondaryTo && (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => go(step.secondaryTo!)} data-testid="guide-secondary">
                {step.secondaryLabel}
              </button>
            )}
          </div>
          <p className="guide-footnote">
            <HeartHandshake size={13} /> 做错了没关系：所有实验都能重来，也不会扣分。
          </p>
        </div>
      )}
    </>
  );
}
