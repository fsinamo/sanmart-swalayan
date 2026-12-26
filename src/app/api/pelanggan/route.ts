import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await query('SELECT * FROM pelanggan ORDER BY nama_pelanggan ASC');
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json();
  if (!b.pelanggan_id || !b.nama_pelanggan) {
    return NextResponse.json({ error: 'Kode dan nama pelanggan wajib diisi.' }, { status: 400 });
  }
  const res = await query(
    `INSERT INTO pelanggan (pelanggan_id, nama_pelanggan, alamat, telp1, status, batas_piutang)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [String(b.pelanggan_id).trim(), String(b.nama_pelanggan).trim(), String(b.alamat || ''), String(b.telp1 || ''), String(b.status || 'A'), Number(b.batas_piutang || 0)]
  );
  return NextResponse.json({ item: res.rows[0] }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID diperlukan.' }, { status: 400 });
  await query('DELETE FROM pelanggan WHERE nomor = $1', [Number(id)]);
  return NextResponse.json({ ok: true });
}
