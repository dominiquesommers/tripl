import { isSignal } from '@angular/core';


export function hasChanges(entity: object, updates: object): boolean {
  return Object.entries(updates).some(([key, next]) => {
    const field = (entity as Record<string, unknown>)[key];
    const current = isSignal(field) ? field() : field;
    return !isSame(current, next);
  });
}

function isSame(a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => (v === '' || v === undefined ? null : v);
  const x = norm(a), y = norm(b);
  if (x === y) return true;
  if (x instanceof Date && y instanceof Date) return x.getTime() === y.getTime();
  if (typeof x === 'object' && typeof y === 'object' && x && y) {
    return JSON.stringify(x) === JSON.stringify(y);
  }
  return false;
}