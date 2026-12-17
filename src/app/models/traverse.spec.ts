import { signal } from '@angular/core';
import { Traverse } from './traverse';

function makeTraverse(options: { tour?: boolean; includesAccommodation?: boolean; booking?: any } = {}) {
  const routeId = 'route-1';
  let traverse: Traverse;
  const source = {
    id: 'visit-1',
    exitDate: () => new Date('2026-01-01T00:00:00Z'),
    entryDate: () => new Date('2026-01-01T00:00:00Z'),
    nights: () => 0,
    nextTraverse: () => traverse,
  };
  const target = {
    id: 'visit-2',
    entryDate: () => new Date(options.tour ? '2026-01-04T00:00:00Z' : '2026-01-02T00:00:00Z'),
    exitDate: () => new Date('2026-01-02T00:00:00Z'),
    nights: () => 0,
    nextTraverse: () => null,
  };
  const route = {
    type: () => 'boat',
    estimated_cost: () => 100,
    estimated_cost_tour: () => 100,
    estimated_cost_tour_basis: () => 'daily',
  };
  const visits = new Map<string, any>([[source.id, source], [target.id, target]]);
  const bookings = options.booking ? [options.booking] : [];
  const trip = {
    routes: signal(new Map([[routeId, route]])),
    routeBookings: signal(new Map(bookings.map((booking: any) => [booking.id, booking]))),
  };
  const plan = {
    visits: signal(visits),
    itinerary: () => [source, target],
  };
  const tripService = { trip: () => trip, plan: () => plan };
  traverse = new Traverse({
    id: 'traverse-1', source_visit_id: source.id, target_visit_id: target.id,
    route_id: routeId, plan_id: 'plan-1', priority: 0,
    rent_until: options.tour ? target.id : null,
    includes_accommodation: options.includesAccommodation ?? false,
  }, tripService as any);
  return traverse;
}

function booking(overrides: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {
    id: 'booking-1', route_id: 'route-1', final_price: 100,
    departure_at: '2026-01-02T10:00:00Z', arrival_at: '2026-01-02T12:00:00Z',
    accommodation_pct: null, food_pct: null, activity_pct: null,
    ...overrides,
  };
  return {
    id: data['id'],
    route_id: data['route_id'],
    final_price: () => data['final_price'],
    departure_at: () => data['departure_at'],
    arrival_at: () => data['arrival_at'],
    accommodation_pct: () => data['accommodation_pct'],
    food_pct: () => data['food_pct'],
    activity_pct: () => data['activity_pct'],
  };
}

describe('Traverse route cost shares', () => {
  it('uses the default split for an unbooked estimate', () => {
    const traverse = makeTraverse();
    const summary = traverse.regularSummary()!;
    expect(summary.booked).toBe(false);
    expect(summary.projB.total).toBe(100);
    expect(summary.projB.transport).toBe(100);
    expect(summary.projB.accommodation).toBe(0);
  });

  it('splits each overlapping regular booking with its own shares', () => {
    const first = booking({ id: 'first', accommodation_pct: 25 });
    const second = booking({ id: 'second', food_pct: 20, activity_pct: 10 });
    const traverse = makeTraverse({ booking: first });
    const service = (traverse as any).tripService;
    service.trip().routeBookings.set(new Map([[first.id, first], [second.id, second]]));

    const summary = traverse.regularSummary()!;
    expect(summary.act).toBe(200);
    expect(summary.actB.accommodation).toBeCloseTo(100 / 1.5);
    expect(summary.actB.food).toBeCloseTo(100 * 0.2 / 1.7);
    expect(summary.actB.activities).toBeCloseTo(100 * 0.5 / 1.7);
    expect(summary.actB.transport).toBeCloseTo(200 - 100 / 1.5 - 100 * 0.7 / 1.7);
  });

  it('uses booking shares for covered tour dates and estimates the uncovered dates', () => {
    const bookedDay = booking({
      departure_at: '2026-01-02T10:00:00Z', arrival_at: '2026-01-02T12:00:00Z',
      final_price: 50, activity_pct: 20,
    });
    const traverse = makeTraverse({ tour: true, includesAccommodation: true, booking: bookedDay });
    const summary = traverse.tourSummary()!;

    expect(summary.days).toBe(4);
    expect(summary.proj.total).toBe(350);
    expect(summary.proj.activities).toBeCloseTo(50 / 3);
    expect(summary.proj.accommodation).toBeCloseTo(150 + 50 / 3);
    expect(summary.proj.transport).toBeCloseTo(150 + 50 / 3);
  });
});
