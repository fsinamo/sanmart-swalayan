import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  const res = q
    ? await query(
        `SELECT * FROM pemasok WHERE pemasok_id ILIKE $1 OR nama_perusahaan ILIKE $1 OR nama_sales ILIKE $1 ORDER BY nama_perusahaan ASC`,
        [`%${q}%`]
      )
    : await query(`SELECT * FROM pemasok ORDER BY nama_perusahaan ASC`);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json();
  if (!b.pemasok_id || !b.nama_perusahaan) {
    return NextResponse.json({ error: 'Kode pemasok dan nama perusahaan wajib diisi.' }, { status: 400 });
  }
  const dup = await query<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM pemasok WHERE UPPER(pemasok_id)=UPPER($1)',
    [String(b.pemasok_id).trim()]
  );
  if (Number(dup.rows[0]?.cnt ?? 0) > 0) {
    return NextResponse.json({ error: 'Kode pemasok sudah digunakan.' }, { status: 409 });
  }
  const res = await query(
    `INSERT INTO pemasok (pemasok_id, nama_perusahaan, nama_sales, alamat, telp1, telp2, telp3, tgl_aktif, status, hutang)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [
      String(b.pemasok_id).trim(),
      String(b.nama_perusahaan).trim(),
      String(b.nama_sales || '').trim(),
      String(b.alamat || '').trim(),
      String(b.telp1 || '').trim(),
      String(b.telp2 || '').trim(),
      String(b.telp3 || '').trim(),
      String(b.tgl_aktif || new Date().toISOString().slice(0, 10)),
      String(b.status || 'A'),
      Number(b.hutang || 0),
    ]
  );
  return NextResponse.json({ item: res.rows[0] }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json();
  const res = await query(
    `UPDATE pemasok SET nama_perusahaan=$1, nama_sales=$2, alamat=$3, telp1=$4, telp2=$5, telp3=$6, status=$7, hutang=$8
     WHERE nomor=$9 RETURNING *`,
    [b.nama_perusahaan, b.nama_sales, b.alamat, b.telp1, b.telp2, b.telp3, b.status || 'A', Number(b.hutang || 0), Number(b.nomor)]
  );
  return NextResponse.json({ item: res.rows[0] });
}
