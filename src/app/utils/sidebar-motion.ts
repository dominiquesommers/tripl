export interface SidebarMotion {
  duration: number;                 // ms
  easing: (t: number) => number;
}

const FALLBACK = { duration: 350, bezier: [0.32, 0.72, 0, 1] as const };

function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    // Newton-Raphson
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    // Bisection fallback
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 20; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

/** Reads --sidebar-dur and --sidebar-ease from :root so the map matches the CSS. */
export function readSidebarMotion(): SidebarMotion {
  const style = getComputedStyle(document.documentElement);

  const rawDur = style.getPropertyValue('--sidebar-dur').trim();       // "0.35s" | "350ms"
  const num = parseFloat(rawDur);
  const duration = Number.isNaN(num)
    ? FALLBACK.duration
    : rawDur.endsWith('ms') ? num : num * 1000;

  const rawEase = style.getPropertyValue('--sidebar-ease').trim();     // "cubic-bezier(...)"
  const m = rawEase.match(/cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/);
  const [a, b, c, d] = m ? m.slice(1, 5).map(parseFloat) : FALLBACK.bezier;

  return { duration, easing: cubicBezier(a, b, c, d) };
}