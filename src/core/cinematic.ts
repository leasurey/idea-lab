import { flushSync } from 'react-dom';
import type { NavigateFunction } from 'react-router-dom';

type VTDocument = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> };
};

let gateNavigator: NavigateFunction | null = null;

export function setGateNavigator(navigate: NavigateFunction): void {
  gateNavigator = navigate;
}

export function isReducedMotion(): boolean {
  if (typeof document === 'undefined') return true;
  const root = document.documentElement;
  return (
    root.dataset.reduceMotion === 'true' ||
    (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Navigate through the institute's iris gate: a circular View Transition opens from the
 * clicked point (or the viewport centre) while the persistent facility canvas warps.
 * Falls back to a normal navigation when the API or motion is unavailable.
 */
export function navigateWithGate(navigate: NavigateFunction, to: string, point?: { x: number; y: number }): void {
  if (typeof document === 'undefined') {
    navigate(to);
    return;
  }
  const root = document.documentElement;
  const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const h = typeof window !== 'undefined' ? window.innerHeight : 900;
  const x = Math.max(0, Math.min(w, point?.x ?? w / 2));
  const y = Math.max(0, Math.min(h, point?.y ?? h / 2));
  root.style.setProperty('--gate-x', `${Math.round(x)}px`);
  root.style.setProperty('--gate-y', `${Math.round(y)}px`);

  const doc = document as VTDocument;
  const nativeVT = typeof doc.startViewTransition === 'function';
  if (isReducedMotion() || !nativeVT) {
    navigate(to);
    return;
  }

  // If the destination is already on screen there is nothing to transition.
  const currentHash = window.location.hash.replace(/^#/, '');
  if (currentHash === to) {
    navigate(to);
    return;
  }

  root.dataset.vt = 'active';
  try {
    const transition = doc.startViewTransition!(() => {
      flushSync(() => navigate(to));
    });
    transition.finished
      .catch(() => undefined)
      .finally(() => {
        // Keep the marker after the first gate so the fallback route-enter animation does not
        // replay on top of an already finished view transition.
        root.dataset.vt = 'settled';
      });
  } catch {
    delete root.dataset.vt;
    navigate(to);
  }
}

/** Programmatic navigation that still uses the iris gate when possible. */
export function gateNavigate(to: string, point?: { x: number; y: number }): void {
  if (gateNavigator) navigateWithGate(gateNavigator, to, point);
  else if (typeof window !== 'undefined') window.location.hash = `#${to}`;
}
