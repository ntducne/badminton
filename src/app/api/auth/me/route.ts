import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ user: null });
  }

  const db = await getDb();
  const user = await db.collection('users').findOne(
    {
      $or: [
        ...(sessionUser.id ? [{ id: sessionUser.id }] : []),
        ...(sessionUser.phone ? [{ phone: sessionUser.phone }] : []),
      ],
      isActive: true,
    },
    { projection: { _id: 0, password: 0, passwordChangedAt: 0 } }
  );

  if (!user) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({ user: { ...user, role: sessionUser.role } });
}
