import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { parseJsonBody, updateMemberSchema, RequestValidationError, validationErrorResponse } from '@/lib/api-validation';
import type { QuarterMember, User } from '@/lib/types';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });

    const { id } = await params;
    const body = await parseJsonBody(req, updateMemberSchema);
    const db = await getDb();

    const quarterMember = await db.collection<QuarterMember>('quarter_members').findOne({ id });
    if (!quarterMember) {
      return NextResponse.json({ error: 'Không tìm thấy thành viên trong quý' }, { status: 404 });
    }

    if (
      quarterMember.userId === currentUser.id ||
      (currentUser.phone && quarterMember.userPhone === currentUser.phone)
    ) {
      return NextResponse.json(
        { error: 'Tài khoản đang đăng nhập không thể sửa chính nó' },
        { status: 403 }
      );
    }

    const updates: Partial<QuarterMember> = {};
    if (body.name !== undefined) updates.userName = body.name.trim();
    if (body.phone !== undefined) updates.userPhone = body.phone.trim();
    if (body.fixedCourtFee !== undefined) updates.fixedCourtFee = Number(body.fixedCourtFee);
    if (body.paidAmount !== undefined) {
      updates.paidAmount = Number(body.paidAmount);
      const targetFee = updates.fixedCourtFee ?? quarterMember.fixedCourtFee;
      updates.paymentStatus =
        targetFee > 0 && updates.paidAmount >= targetFee
          ? 'PAID'
          : updates.paidAmount > 0
          ? 'PARTIAL'
          : 'UNPAID';
    }
    if (body.notes !== undefined) updates.notes = body.notes;

    await db.collection<QuarterMember>('quarter_members').updateOne({ id }, { $set: updates });

    // Cập nhật User tương ứng nếu có thay đổi thông tin cá nhân
    if (quarterMember.userId) {
      const userUpdates: Partial<User> = { updatedAt: new Date().toISOString() };
      if (body.name !== undefined) userUpdates.name = body.name.trim();
      if (body.phone !== undefined) userUpdates.phone = body.phone.trim();
      if (body.bankName !== undefined) userUpdates.bankName = body.bankName;
      if (body.bankAccount !== undefined) userUpdates.bankAccount = body.bankAccount;
      if (body.accountName !== undefined) userUpdates.accountName = body.accountName;

      await db.collection<User>('users').updateOne({ id: quarterMember.userId }, { $set: userUpdates });
    }

    // Audit log
    await db.collection('audit_logs').insertOne({
      id: `audit:member:update:${crypto.randomUUID()}`,
      entityType: 'QUARTER_MEMBER',
      entityId: id,
      action: 'UPDATE',
      oldData: quarterMember,
      newData: { ...quarterMember, ...updates },
      userId: currentUser.id,
      userName: currentUser.name,
      requestId: req.headers.get('x-request-id') || crypto.randomUUID(),
      reason: `Cập nhật thông tin thành viên ${quarterMember.userName}`,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, member: { ...quarterMember, ...updates } });
  } catch (error: unknown) {
    if (error instanceof RequestValidationError) {
      return validationErrorResponse(error);
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi cập nhật thành viên' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });

    const { id } = await params;
    const db = await getDb();

    const quarterMember = await db.collection<QuarterMember>('quarter_members').findOne({ id });
    if (!quarterMember) {
      return NextResponse.json({ error: 'Không tìm thấy thành viên trong quý' }, { status: 404 });
    }

    if (
      quarterMember.userId === currentUser.id ||
      (currentUser.phone && quarterMember.userPhone === currentUser.phone)
    ) {
      return NextResponse.json(
        { error: 'Tài khoản đang đăng nhập không thể xóa chính nó' },
        { status: 403 }
      );
    }

    // Đánh dấu rời quý (soft delete) để bảo toàn dữ liệu tài chính lịch sử
    const today = new Date().toISOString().slice(0, 10);
    await db.collection<QuarterMember>('quarter_members').updateOne(
      { id },
      { $set: { isActive: false, leftDate: today } }
    );

    // Audit log
    await db.collection('audit_logs').insertOne({
      id: `audit:member:delete:${crypto.randomUUID()}`,
      entityType: 'QUARTER_MEMBER',
      entityId: id,
      action: 'DELETE',
      oldData: quarterMember,
      newData: { isActive: false, leftDate: today },
      userId: currentUser.id,
      userName: currentUser.name,
      requestId: req.headers.get('x-request-id') || crypto.randomUUID(),
      reason: `Xóa thành viên ${quarterMember.userName} khỏi quý ${quarterMember.quarterId}`,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, message: 'Đã xóa thành viên khỏi quý' });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi xóa thành viên' }, { status: 500 });
  }
}
