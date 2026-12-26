import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const mode = req.nextUrl.searchParams.get('mode') || 'journal';
  const tanggal = req.nextUrl.searchParams.get('tanggal') || todayISO();
  const tid = req.nextUrl.searchParams.get('transaksi_id') || '';

  if (mode === 'copy' && tid) {
    const [head, detail] = await Promise.all([
      query('SELECT * FROM transaksi_utama WHERE transaksi_id = $1 LIMIT 1', [tid]),
      query('SELECT * FROM transaksi_detail WHERE transaksi_id = $1 ORDER BY nomor ASC', [tid]),
    ]);
    return NextResponse.json({ head: head.rows[0] || null, items: detail.rows });
  }

  const [trxCount, sumRes, recent] = await Promise.all([
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM transaksi_utama WHERE employee_id = $1 AND tgl_transaksi = $2`,
      [user.username, tanggal]
    ),
    query<{ total_rupiah: string; total_qty: string; total_disc: string }>(
      `SELECT COALESCE(SUM(total_harga),0)::text AS total_rupiah, COALESCE(SUM(jumlah),0)::text AS total_qty, COALESCE(SUM(disc),0)::text AS total_disc
       FROM transaksi_detail WHERE kasir = $1 AND tgl_transaksi = $2::date`,
      [user.username, tanggal]
    ),
    query(
      `SELECT transaksi_id, total_rupiah, bayar, sisa, waktu FROM transaksi_utama
       WHERE employee_id = $1 ORDER BY nomor DESC LIMIT 15`,
      [user.username]
    ),
  ]);

  return NextResponse.json({
    kasir: user.username,
    tanggal,
    totalTransaksi: Number(trxCount.rows[0]?.cnt ?? 0),
    totalItem: Number(sumRes.rows[0]?.total_qty ?? 0),
    totalDisc: Number(sumRes.rows[0]?.total_disc ?? 0),
    totalPenjualan: Number(sumRes.rows[0]?.total_rupiah ?? 0),
    recent: recent.rows,
  });
}
