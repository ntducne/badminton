import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { ServiceError, withTransaction } from './service';
import type { Venue } from './types';

export type VenueInput = {
  name: string;
  address?: string;
  phone?: string;
  googleMapUrl?: string;
  defaultHourlyRate: number;
  notes?: string;
  courts: Array<{ id?: string; courtNumber: string; hourlyRate?: number }>;
};

const venueNotFound = () => new ServiceError('Dữ liệu không hợp lệ', 404, 'VENUE_NOT_FOUND');

const withCourtIds = (courts: VenueInput['courts']) => courts.map((court) => ({
  ...court, id: court.id || `c-${crypto.randomUUID()}`,
}));

export async function listVenues() {
  return (await getDb()).collection<Venue>('venues').find({}, { projection: { _id: 0 } }).sort({ name: 1 }).toArray();
}

export async function getVenue(id: string) {
  const venue = await (await getDb()).collection<Venue>('venues').findOne({ id }, { projection: { _id: 0 } });
  if (!venue) throw venueNotFound();
  return venue;
}

export async function createVenue(input: VenueInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const venue: Venue = {
      ...input,
      id: `v-${crypto.randomUUID()}`,
      courts: withCourtIds(input.courts),
      createdAt: new Date().toISOString(),
    };
    await db.collection<Venue>('venues').insertOne({ ...venue }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'VENUE', entityId: venue.id, action: 'CREATE', newData: venue,
    });
    return venue;
  });
}

export async function updateVenue(id: string, input: Partial<VenueInput>, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const venues = db.collection<Venue>('venues');
    const current = await venues.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw venueNotFound();
    const { courts, ...rest } = input;
    const next: Venue = { ...current, ...rest, ...(courts ? { courts: withCourtIds(courts) } : {}) };
    await venues.replaceOne({ id }, next, { session: mongoSession });
    if (next.name !== current.name) {
      await db.collection('schedules').updateMany(
        { venueId: id }, { $set: { venueName: next.name } }, { session: mongoSession }
      );
    }
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'VENUE', entityId: id, action: 'UPDATE', oldData: current, newData: next,
    });
    return next;
  });
}

export async function deleteVenue(id: string, actor: AuthSessionUser, requestId: string) {
  await withTransaction(async (db, mongoSession) => {
    const venues = db.collection<Venue>('venues');
    const current = await venues.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw venueNotFound();
    for (const name of ['sessions', 'schedules', 'court_rentals']) {
      if (await db.collection(name).findOne({ venueId: id }, { session: mongoSession })) {
        throw new ServiceError('Sân đang được sử dụng, không thể xóa', 409, 'VENUE_IN_USE');
      }
    }
    await venues.deleteOne({ id }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'VENUE', entityId: id, action: 'DELETE', oldData: current,
    });
  });
}
