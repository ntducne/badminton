import { getDb, getMongoClient } from './db.ts';
import { ensureOperationalIndexes } from './db-indexes.ts';
import bcrypt from 'bcryptjs';
import type { User } from './types.ts';

export async function resetDatabase() {
  const db = await getDb();
  console.log(`[RESET] Connecting to database: ${db.databaseName}`);

  // 1. Lấy danh sách tất cả collections hiện có và xóa sạch dữ liệu
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    if (!col.name.startsWith('system.')) {
      const count = await db.collection(col.name).countDocuments();
      await db.collection(col.name).deleteMany({});
      console.log(`[RESET] Cleared collection "${col.name}" (${count} documents removed)`);
    }
  }

  // 2. Tạo lại các indexes quan trọng cho database
  await ensureOperationalIndexes(db);
  await db.collection('users').createIndex({ phone: 1 }, { unique: true });
  await db.collection('users').createIndex({ id: 1 }, { unique: true });
  console.log('[RESET] Recreated database indexes.');

  // 3. Tạo tài khoản OWNER duy nhất sẵn sàng sử dụng
  const hashedPassword = await bcrypt.hash('123456', 10);
  const ownerUser: User = {
    id: 'u-owner',
    name: process.env.VIETQR_ACCOUNT_NAME ? 'Nguyễn Đức Tùng' : 'Chủ nhiệm CLB',
    phone: process.env.VIETQR_ACCOUNT_NO || '0988888888',
    email: 'owner@badminton.club',
    password: hashedPassword,
    role: 'OWNER',
    bankName: 'MBBank',
    bankAccount: process.env.VIETQR_ACCOUNT_NO || '0988888888',
    accountName: process.env.VIETQR_ACCOUNT_NAME || 'NGUYEN DUC TUNG',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await db.collection<User>('users').insertOne(ownerUser);
  console.log('[RESET] Created initial OWNER user:');
  console.log({
    id: ownerUser.id,
    name: ownerUser.name,
    phone: ownerUser.phone,
    role: ownerUser.role,
    passwordPlain: '123456',
  });

  // Ghi audit log khởi tạo
  await db.collection('audit_logs').insertOne({
    id: `audit:db:reset:${crypto.randomUUID()}`,
    entityType: 'USER',
    entityId: ownerUser.id,
    action: 'CREATE',
    oldData: null,
    newData: { phone: ownerUser.phone, role: ownerUser.role, name: ownerUser.name },
    userId: ownerUser.id,
    userName: ownerUser.name,
    requestId: 'system-db-reset',
    reason: 'Initial database wipe and single OWNER account creation',
    createdAt: new Date().toISOString(),
  });

  // 4. Tạo Quý hoạt động mặc định
  const now = new Date();
  const year = now.getFullYear();
  const qNum = Math.ceil((now.getMonth() + 1) / 3);
  const startMonth = String((qNum - 1) * 3 + 1).padStart(2, '0');
  const endMonth = String(qNum * 3).padStart(2, '0');
  const lastDay = new Date(year, qNum * 3, 0).getDate();

  const activeQuarter = {
    id: `q-${year}-${qNum}`,
    name: `Quý ${qNum}/${year}`,
    year,
    quarterNumber: qNum,
    startDate: `${year}-${startMonth}-01`,
    endDate: `${year}-${endMonth}-${lastDay}`,
    status: 'ACTIVE' as const,
    version: 0,
    settlementVersion: 0,
    roundingUnit: 1000,
    cancellationFeePolicy: 'NONE' as const,
    balanceCarryPolicy: 'SETTLE_NOW' as const,
    defaultGuestSurcharge: 10000,
    defaultTargetPlayers: 8,
    startingBalance: 0,
    currentBalance: 0,
    autoTransferBalance: true,
    createdAt: now.toISOString(),
  };
  await db.collection('quarters').insertOne(activeQuarter);

  // 5. Thêm tài khoản Owner vào Quý hiện tại
  const ownerMember = {
    id: `qm-${crypto.randomUUID()}`,
    quarterId: activeQuarter.id,
    userId: ownerUser.id,
    userName: ownerUser.name,
    userPhone: ownerUser.phone,
    fixedCourtFee: 0,
    paidAmount: 0,
    paymentStatus: 'PAID' as const,
    joinedDate: now.toISOString().slice(0, 10),
    refundAmount: 0,
    isActive: true,
    notes: 'Chủ nhiệm CLB',
  };
  await db.collection('quarter_members').insertOne(ownerMember);

  console.log(`[RESET] Initialized active quarter "${activeQuarter.name}" with Owner as first member.`);
  console.log('[RESET] Database reset complete! Ready for fresh operation.');
}

// Chạy trực tiếp nếu script được gọi từ CLI
if (process.argv[1]?.endsWith('reset-db.ts')) {
  resetDatabase()
    .then(async () => {
      const client = await getMongoClient();
      await client.close();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[RESET ERROR]:', err);
      process.exit(1);
    });
}
