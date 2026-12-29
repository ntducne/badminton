import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { createSessionSchema, pagedSessionsQuerySchema, parseJsonBody, parseQuery } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { findPage } from '@/lib/find-page';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { SESSION_LIST_SORT, sessionFilter, upcomingAt } from '@/lib/list-filters';
import { sanitizeSessionForUser } from '@/lib/policy';
import { todayInVietnam } from '@/lib/schedule-dates';
import { createSession } from '@/lib/session-service';
import type { Session } from '@/lib/types';

export const GET = route('Lỗi tải danh sách buổi đánh', async (req) => {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;
  if (params.get('page')) {
    const { page, pageSize, ...query } = parseQuery(req.url, pagedSessionsQuerySchema);
    const collection = (await getDb()).collection<Session>('sessions');
    const [{ items, pagination }, all, open, settled] = await Promise.all([
      findPage(collection, sessionFilter(query), SESSION_LIST_SORT, { page, pageSize }, upcomingAt(todayInVietnam())),
      collection.countDocuments(sessionFilter({ quarterId: query.quarterId })),
      collection.countDocuments(sessionFilter({ quarterId: query.quarterId, status: 'OPEN' })),
      collection.countDocuments(sessionFilter({ quarterId: query.quarterId, status: 'SETTLED' })),
    ]);
    return NextResponse.json({
      sessions: items.map((session) => sanitizeSessionForUser(session, user)),
      pagination,
      counts: { ALL: all, OPEN: open, SETTLED: settled },
    });
  }
  const quarterId = params.get('quarterId');
  const filter: Filter<Session> = quarterId ? { quarterId } : {};
  const sessions = await (await getDb()).collection<Session>('sessions')
    .find(filter).sort({ sessionDate: -1, startTime: -1 }).toArray();
  return NextResponse.json({ sessions: sessions.map((session) => sanitizeSessionForUser(session, user)) });
});

export const POST = route('Lỗi tạo buổi đánh', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, createSessionSchema);
  const session = await createSession(body, user, requestIdOf(req));
  return NextResponse.json({ success: true, session });
});
