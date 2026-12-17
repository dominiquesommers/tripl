import { Injectable } from '@angular/core';
import { del, get, keys, set } from 'idb-keyval';
import { TripDataPackage } from '../models/trip';
import { TripsDataPackage } from '../models/user';
import { PlanDataPackage } from '../models/plan';

const SCHEMA = 1;
const PRIVATE_MAX_AGE_MS = 30 * 24 * 3600 * 1000;
const PRIVATE_KEYS = ['expenses', 'placeBookings', 'routeBookings', 'members'] as const;
type Role = 'owner' | 'member' | 'viewer';
type RecordValue<T> = { schema: number; savedAt: number; data: T };
const PLAN_PRIVATE_FIELDS = ['cost', 'booked_days', 'rent_until', 'includes_accommodation', 'includes_food', 'includes_activities'] as const;
export type PrivateTripRecord = RecordValue<Partial<TripDataPackage>> & { uid: string; role: Role };

export function splitPackage(pkg: TripDataPackage): { public: TripDataPackage; private: Partial<TripDataPackage> } {
  const publicPart: any = { ...pkg };
  const privatePart: any = {};
  for (const key of PRIVATE_KEYS) {
    privatePart[key] = (pkg as any)[key] ?? [];
    publicPart[key] = [];
  }
  return { public: publicPart, private: privatePart };
}

function splitPlan(pkg: PlanDataPackage): { public: PlanDataPackage; private: Partial<PlanDataPackage> } {
  const privateById: Record<string, any> = {};
  const traverses = pkg.traverses.map(traverse => {
    const raw: any = { ...traverse };
    const privateFields: any = {};
    for (const field of PLAN_PRIVATE_FIELDS) {
      if (field in raw) privateFields[field] = raw[field];
      delete raw[field];
    }
    if (traverse.id) privateById[traverse.id] = privateFields;
    return raw;
  });
  return { public: { ...pkg, traverses } as PlanDataPackage, private: { traverses: privateById } as any };
}

@Injectable({ providedIn: 'root' })
export class TripCacheService {
  private async safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn(); } catch { return fallback; }
  }
  private async read<T>(key: string): Promise<T | null> {
    return this.safe(async () => {
      const value = await get<RecordValue<T>>(key);
      return value?.schema === SCHEMA ? value.data : null;
    }, null);
  }
  async readMeta(id: string): Promise<TripsDataPackage | null> { return this.read(`meta:${id}`); }
  async readTrip(id: string): Promise<TripDataPackage | null> { return this.read(`trip:${id}`); }
  async readPlan(id: string): Promise<PlanDataPackage | null> { return this.read(`plan:${id}`); }
  async readTripPrivate(id: string, uid: string): Promise<PrivateTripRecord | null> {
    return this.safe(async () => {
      const key = `trip-private:${id}`;
      const value = await get<PrivateTripRecord>(key);
      if (!value) return null;
      if (value.schema !== SCHEMA || value.uid !== uid || (value.role !== 'owner' && value.role !== 'member') || Date.now() - value.savedAt > PRIVATE_MAX_AGE_MS) {
        await del(key); return null;
      }
      return value;
    }, null);
  }
  async writeMeta(id: string, data: TripsDataPackage): Promise<void> { await this.safe(() => set(`meta:${id}`, { schema: SCHEMA, savedAt: Date.now(), data }), undefined); }
  async readPlanPrivate(id: string, uid: string): Promise<Partial<PlanDataPackage> | null> {
    return this.safe(async () => {
      const key = `plan-private:${id}`;
      const value = await get<RecordValue<Partial<PlanDataPackage>> & { uid: string; role: Role }>(key);
      if (!value) return null;
      if (value.schema !== SCHEMA || value.uid !== uid || (value.role !== 'owner' && value.role !== 'member') || Date.now() - value.savedAt > PRIVATE_MAX_AGE_MS) {
        await del(key); return null;
      }
      return value.data;
    }, null);
  }
  async writePlan(id: string, pkg: PlanDataPackage, access: { uid: string | null; role: Role | null }): Promise<void> {
    await this.safe(async () => {
      const parts = splitPlan(pkg);
      await set(`plan:${id}`, { schema: SCHEMA, savedAt: Date.now(), data: parts.public });
      const key = `plan-private:${id}`;
      if (access.uid && (access.role === 'owner' || access.role === 'member')) {
        await set(key, { schema: SCHEMA, savedAt: Date.now(), uid: access.uid, role: access.role, data: parts.private });
      } else await del(key);
    }, undefined);
  }
  async writeTrip(id: string, pkg: TripDataPackage, access: { uid: string | null; role: Role | null }): Promise<void> {
    await this.safe(async () => {
      const parts = splitPackage(pkg);
      await set(`trip:${id}`, { schema: SCHEMA, savedAt: Date.now(), data: parts.public });
      if (access.uid && (access.role === 'owner' || access.role === 'member')) {
        await set(`trip-private:${id}`, { schema: SCHEMA, savedAt: Date.now(), uid: access.uid, role: access.role, data: parts.private });
      } else await del(`trip-private:${id}`);
    }, undefined);
  }
  async clearTripPrivate(id: string): Promise<void> { await this.safe(() => del(`trip-private:${id}`), undefined); }
  async clearPlanPrivate(id: string): Promise<void> { await this.safe(() => del(`plan-private:${id}`), undefined); }
  async clearAllPrivate(): Promise<void> {
    await this.safe(async () => { for (const key of await keys()) if (String(key).startsWith('trip-private:') || String(key).startsWith('plan-private:')) await del(key); }, undefined);
  }
  async clearAll(): Promise<void> { await this.safe(async () => { for (const key of await keys()) await del(key); }, undefined); }
}
