import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { getSessionUser, hasRole } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await query('SELECT id, username, role, is_active, created_at FROM users ORDER BY username ASC');
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!hasRole(user, ['ADMIN'])) {
    return NextResponse.json({ error: 'Hanya ADMIN yang dapat menambah user.' }, { status: 403 });
  }
  const { username, password, role } = await req.json();
  if (!username || !password) {
    return NextResponse.json({ error: 'Username dan password wajib diisi.' }, { status: 400 });
  }
  const hash = await bcrypt.hash(String(password), 10);
  const res = await query(
    `INSERT INTO users (username, password_hash, role) VALUES ($1,$2,$3)
     ON CONFLICT (username) DO NOTHING RETURNING id, username, role, is_active`,
    [String(username).trim(), hash, String(role || 'KASIR').toUpperCase()]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Username sudah digunakan.' }, { status: 409 });
  return NextResponse.json({ item: res.rows[0] }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { username, oldPassword, newPassword } = await req.json();
  const target = username ? String(username).trim() : user.username;
  if (target.toLowerCase() !== user.username.toLowerCase() && !hasRole(user, ['ADMIN'])) {
    return NextResponse.json({ error: 'Tidak memiliki akses.' }, { status: 403 });
  }
  const res = await query<{ id: number; password_hash: string }>(
    'SELECT id, password_hash FROM users WHERE LOWER(username)=LOWER($1) LIMIT 1',
    [target]
  );
  const row = res.rows[0];
  if (!row) return NextResponse.json({ error: 'User tidak ditemukan.' }, { status: 404 });
  if (!hasRole(user, ['ADMIN']) && !(await bcrypt.compare(String(oldPassword || ''), row.password_hash))) {
    return NextResponse.json({ error: 'Password lama tidak sesuai.' }, { status: 400 });
  }
  const hash = await bcrypt.hash(String(newPassword), 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, row.id]);
  return NextResponse.json({ ok: true });
}
