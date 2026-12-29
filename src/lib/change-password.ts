import { getDb } from './db.ts';
import { buildPasswordAudit } from './audit.ts';
import bcrypt from 'bcryptjs';

async function main() {
  const args = process.argv.slice(2);
  const phone = args[0];
  const newPassword = args[1];

  if (!phone || !newPassword) {
    console.error('Cách sử dụng: bun run src/lib/change-password.ts <số_điện_thoại> <mật_khẩu_mới>');
    console.error('Ví dụ: bun run src/lib/change-password.ts 0988888888 12345678');
    process.exit(1);
  }

  const db = await getDb();
  const user = await db.collection('users').findOne({ phone: phone.trim() });

  if (!user) {
    console.error(`Không tìm thấy người dùng có số điện thoại: ${phone}`);
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  const now = new Date().toISOString();

  await db.collection('users').updateOne(
    { _id: user._id },
    {
      $set: {
        password: hashedPassword,
        passwordChangedAt: now,
        updatedAt: now,
      },
    }
  );

  // Ghi audit log
  await db.collection('audit_logs').insertOne(
    buildPasswordAudit({ id: user.id || String(user._id), phone: user.phone }, now)
  );

  console.log(`Đã đổi mật khẩu thành công cho tài khoản:`);
  console.log(`- Tên: ${user.name}`);
  console.log(`- SĐT: ${user.phone}`);
  console.log(`- Vai trò: ${user.role}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Lỗi khi đổi mật khẩu:', err);
  process.exit(1);
});
