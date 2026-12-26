import {Component, computed, inject, Input, input, Signal} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Route } from '../../models/route';
import {AuthService} from '../../services/auth';

@Component({
  selector: 'app-route-tooltip',
  imports: [DecimalPipe],
  standalone: true,
  templateUrl: './route-tooltip.html',
  styleUrl: './route-tooltip.css',
})
export class RouteTooltip {
  authService = inject(AuthService);

  @Input({ required: true }) route!: Signal<Route | null>;

  sortedTraverses = computed(() => {
    return this.route()?.traverses()
      .filter(t => t.entryDate() !== null)
      .sort((a, b) => {
        const dateA = a.entryDate()?.getTime() ?? 0;
        const dateB = b.entryDate()?.getTime() ?? 0;
        return dateA - dateB;
      }) ?? [];
  });

  formatDuration(hours: number): string {
    if (!hours) return '';
    // If you have partial hours (e.g., 2.5), this converts to "2h 30m"
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);

    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  formatDistance(kms: number): string {
    if (!kms) return '';
    return `${Math.round(kms)} km`
  }
}
