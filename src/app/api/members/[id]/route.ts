import { NextResponse } from 'next/server';
import { parseJsonBody, updateMemberSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { getMemberDetail, removeMember, updateMember } from '@/lib/member-service';

export const GET = route<{ id: string }>('Lỗi tải thống kê thành viên', async (_req, { id }) => {
  const user = await requireUser();
  return NextResponse.json(await getMemberDetail(id, user));
});

export const PUT = route<{ id: string }>('Lỗi cập nhật thành viên', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, updateMemberSchema);
  const member = await updateMember(id, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, member });
});

export const DELETE = route<{ id: string }>('Lỗi xóa thành viên', async (req, { id }) => {
  const user = await requireManager();
  await removeMember(id, user, requestIdOf(req));
  return NextResponse.json({ success: true, message: 'Đã xóa thành viên khỏi quý' });
});
