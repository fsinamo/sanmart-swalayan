import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const type = sp.get('type') || 'penjualan-tanggal';
  const from = sp.get('from') || todayISO();
  const to = sp.get('to') || todayISO();

  try {
    switch (type) {
      case 'penjualan-tanggal': {
        const res = await query(
          `SELECT tgl_transaksi::text AS tanggal, COUNT(DISTINCT transaksi_id)::int AS jml_trx,
                  SUM(jumlah)::numeric AS total_qty, SUM(disc)::numeric AS total_disc,
                  SUM(total_harga)::numeric AS total_penjualan,
                  SUM((harga_jual - harga_beli) * jumlah - disc)::numeric AS est_laba
           FROM transaksi_detail
           WHERE tgl_transaksi BETWEEN $1::date AND $2::date
           GROUP BY tgl_transaksi
           ORDER BY tgl_transaksi DESC`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'penjualan-detail': {
        const res = await query(
          `SELECT transaksi_id, tgl_transaksi::text AS tanggal, item_id, nama_item, jumlah, harga_jual, disc, total_harga, kasir, waktu
           FROM transaksi_detail
           WHERE tgl_transaksi BETWEEN $1::date AND $2::date
           ORDER BY nomor DESC
           LIMIT 500`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'penjualan-jenis': {
        const res = await query(
          `SELECT COALESCE(b.jenis, 'LAINNYA') AS jenis, SUM(d.jumlah)::numeric AS total_qty, SUM(d.total_harga)::numeric AS total_penjualan
           FROM transaksi_detail d
           LEFT JOIN barang_jasa b ON b.item_id = d.item_id
           WHERE d.tgl_transaksi BETWEEN $1::date AND $2::date
           GROUP BY COALESCE(b.jenis, 'LAINNYA')
           ORDER BY total_penjualan DESC`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'penjualan-kasir': {
        const res = await query(
          `SELECT COALESCE(kasir, '-') AS kasir, COUNT(DISTINCT transaksi_id)::int AS jml_trx,
                  SUM(jumlah)::numeric AS total_qty, SUM(total_harga)::numeric AS total_penjualan
           FROM transaksi_detail
           WHERE tgl_transaksi BETWEEN $1::date AND $2::date
           GROUP BY COALESCE(kasir, '-')
           ORDER BY total_penjualan DESC`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'penjualan-supplier': {
        const res = await query(
          `SELECT COALESCE(p.nama_perusahaan, b.produsen, '-') AS supplier, SUM(d.jumlah)::numeric AS total_qty, SUM(d.total_harga)::numeric AS total_penjualan
           FROM transaksi_detail d
           LEFT JOIN barang_jasa b ON b.item_id = d.item_id
           LEFT JOIN pemasok p ON p.pemasok_id = b.produsen
           WHERE d.tgl_transaksi BETWEEN $1::date AND $2::date
           GROUP BY COALESCE(p.nama_perusahaan, b.produsen, '-')
           ORDER BY total_penjualan DESC`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'ranking': {
        const res = await query(
          `SELECT d.item_id, COALESCE(MAX(d.nama_item), d.item_id) AS nama_item,
                  SUM(d.jumlah)::numeric AS total_qty, SUM(d.total_harga)::numeric AS total_penjualan
           FROM transaksi_detail d
           WHERE d.tgl_transaksi BETWEEN $1::date AND $2::date
           GROUP BY d.item_id
           ORDER BY total_qty DESC
           LIMIT 100`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'pembelian': {
        const res = await query(
          `SELECT p.pembelian_id, p.nomor_faktur, p.tgl_pembelian::text AS tanggal,
                  COALESCE(s.nama_perusahaan, p.pemasok_id) AS supplier, p.total_rupiah, p.status_pembayaran
           FROM pembelian_utama p
           LEFT JOIN pemasok s ON s.pemasok_id = p.pemasok_id
           WHERE p.tgl_pembelian BETWEEN $1::date AND $2::date
           ORDER BY p.tgl_pembelian DESC, p.nomor DESC`,
          [from, to]
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'retur-kasir': {
        const res = await query(
          `SELECT transaksi_id, diretur_oleh, tanggal_retur, waktu_retur FROM catatan_retur ORDER BY nomor DESC LIMIT 200`
        );
        return NextResponse.json({ rows: res.rows });
      }
      case 'barang-bs': {
        const res = await query(
          `SELECT kodeb, namab, kodesupp, bsjum, hrgbeli, hrgjual, grup, lokasi FROM barang_bs ORDER BY id DESC LIMIT 300`
        );
        return NextResponse.json({ rows: res.rows });
      }
      default:
        return NextResponse.json({ error: 'Tipe laporan tidak dikenal.' }, { status: 400 });
    }
  } catch (err) {
    console.error('GET /api/laporan error:', err);
    return NextResponse.json({ error: 'Gagal memuat laporan.' }, { status: 500 });
  }
}
