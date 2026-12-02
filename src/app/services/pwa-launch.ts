import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router, UrlTree, CanActivateFn } from '@angular/router';
import { filter } from 'rxjs';

const LAST_TRIP_KEY = 'tripl:last-trip-plan:v1';
interface LastTripPlan { tripId: string; planId: string | null; }

@Injectable({ providedIn: 'root' })
export class PwaLaunchService {
  private readonly router = inject(Router);

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe(event => this.rememberTripUrl(event.urlAfterRedirects));
  }

  isStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)').matches === true
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  }

  lastTripUrl(): UrlTree | null {
    if (typeof window === 'undefined') return null;
    try {
      const value = JSON.parse(window.localStorage.getItem(LAST_TRIP_KEY) ?? 'null') as LastTripPlan | null;
      if (!value || !this.isSafeSegment(value.tripId)) return null;
      const segments = ['/trip', value.tripId];
      if (value.planId && this.isSafeSegment(value.planId)) segments.push(value.planId);
      return this.router.createUrlTree(segments);
    } catch {
      return null;
    }
  }

  private rememberTripUrl(url: string): void {
    if (typeof window === 'undefined') return;
    try {
      const segments = this.router.parseUrl(url).root.children['primary']?.segments.map(segment => segment.path) ?? [];
      if (segments[0] !== 'trip' || !this.isSafeSegment(segments[1])) return;
      const value: LastTripPlan = {
        tripId: segments[1],
        planId: this.isSafeSegment(segments[2]) ? segments[2] : null
      };
      window.localStorage.setItem(LAST_TRIP_KEY, JSON.stringify(value));
    } catch {
      // Storage can be unavailable in private browsing or when access is blocked.
    }
  }

  private isSafeSegment(value: unknown): value is string {
    return typeof value === 'string' && value.length > 0 && value !== '.' && value !== '..' && !value.includes('/');
  }
}

export const standaloneLastTripGuard: CanActivateFn = () => {
  const launchService = inject(PwaLaunchService);
  if (!launchService.isStandalone()) return true;
  return launchService.lastTripUrl() ?? true;
};
