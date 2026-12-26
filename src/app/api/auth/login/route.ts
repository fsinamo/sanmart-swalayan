import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { signSession, getSessionCookieName } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json({ error: 'Username dan password wajib diisi.' }, { status: 400 });
    }

    const res = await query<{ id: number; username: string; password_hash: string; role: string; is_active: boolean }>(
      'SELECT id, username, password_hash, role, is_active FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [String(username).trim()]
    );

    const user = res.rows[0];
    if (!user || !user.is_active) {
      return NextResponse.json({ error: 'Username atau password tidak sesuai.' }, { status: 401 });
    }

    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Username atau password tidak sesuai.' }, { status: 401 });
    }

    const token = signSession({ id: user.id, username: user.username, role: user.role });
    const response = NextResponse.json({
      user: { id: user.id, username: user.username, role: user.role },
    });
    response.cookies.set(getSessionCookieName(), token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 16,
    });
    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Gagal memproses login. Periksa koneksi database.' }, { status: 500 });
  }
}
