import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await query('SELECT nomor, kd_jenis_barang, keterangan FROM jenis_barang ORDER BY keterangan ASC NULLS LAST');
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { kd_jenis_barang, keterangan } = await req.json();
  if (!kd_jenis_barang || !keterangan) {
    return NextResponse.json({ error: 'Kode dan keterangan wajib diisi.' }, { status: 400 });
  }
  const dup = await query<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM jenis_barang WHERE UPPER(kd_jenis_barang)=UPPER($1) OR UPPER(keterangan)=UPPER($2)',
    [kd_jenis_barang, keterangan]
  );
  if (Number(dup.rows[0]?.cnt ?? 0) > 0) {
    return NextResponse.json({ error: 'Kode / nama jenis tersebut sudah digunakan.' }, { status: 409 });
  }
  const res = await query(
    'INSERT INTO jenis_barang (kd_jenis_barang, keterangan) VALUES ($1, $2) RETURNING *',
    [String(kd_jenis_barang).trim(), String(keterangan).trim()]
  );
  return NextResponse.json({ item: res.rows[0] }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID diperlukan.' }, { status: 400 });
  await query('DELETE FROM jenis_barang WHERE nomor = $1', [Number(id)]);
  return NextResponse.json({ ok: true });
}
