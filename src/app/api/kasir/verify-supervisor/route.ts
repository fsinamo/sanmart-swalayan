import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { username, password, action } = await req.json();
  if (!username || !password) {
    return NextResponse.json({ error: 'Username dan password supervisor wajib diisi.' }, { status: 400 });
  }

  const res = await query<{ username: string; password_hash: string; role: string }>(
    `SELECT username, password_hash, role FROM users WHERE LOWER(username)=LOWER($1) AND is_active=TRUE LIMIT 1`,
    [String(username).trim()]
  );
  const sup = res.rows[0];
  if (!sup || !(await bcrypt.compare(String(password), sup.password_hash))) {
    return NextResponse.json({ error: 'Otorisasi gagal: username atau password salah.' }, { status: 401 });
  }

  const allowed =
    action === 'discount'
      ? ['ADMIN', 'KEUANGAN']
      : ['ADMIN', 'KEUANGAN', 'STAF', 'LAIN-LAIN'];

  if (!allowed.includes(sup.role.toUpperCase())) {
    return NextResponse.json({ error: `Role ${sup.role} tidak berwenang untuk aksi ini.` }, { status: 403 });
  }

  return NextResponse.json({ authorized: true, supervisor: sup.username, role: sup.role });
}
