import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const today = todayISO();
    const [kpiBarang, kpiToday, topItems, recentTrx, lowStock, poPending] = await Promise.all([
      query<{
        total_sku: string;
        stok_menipis: string;
        total_bs: string;
        nilai_persediaan: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_sku,
          COUNT(*) FILTER (WHERE (jumlah + jumlah_di_gudang) < minimum_jumlah AND minimum_jumlah > 0)::text AS stok_menipis,
          COALESCE(SUM(bs), 0)::text AS total_bs,
          COALESCE(SUM((jumlah + jumlah_di_gudang) * harga_beli), 0)::text AS nilai_persediaan
        FROM barang_jasa
      `),
      query<{ trx_count: string; omzet: string; item_qty: string }>(`
        SELECT
          COUNT(DISTINCT transaksi_id)::text AS trx_count,
          COALESCE(SUM(total_harga), 0)::text AS omzet,
          COALESCE(SUM(jumlah), 0)::text AS item_qty
        FROM transaksi_detail
        WHERE tgl_transaksi = $1::date
      `, [today]),
      query<{ item_id: string; nama_item: string; qty: string; total: string }>(`
        SELECT item_id, COALESCE(MAX(nama_item), item_id) AS nama_item, SUM(jumlah)::text AS qty, SUM(total_harga)::text AS total
        FROM transaksi_detail
        GROUP BY item_id
        ORDER BY SUM(jumlah) DESC
        LIMIT 8
      `),
      query<{ transaksi_id: string; employee_id: string; tgl_transaksi: string; total_rupiah: string; waktu: string }>(`
        SELECT transaksi_id, employee_id, tgl_transaksi, total_rupiah::text, waktu
        FROM transaksi_utama
        ORDER BY nomor DESC
        LIMIT 8
      `),
      query<{ item_id: string; barcode: string; nama_item: string; jumlah: string; jumlah_di_gudang: string; minimum_jumlah: string; produsen: string }>(`
        SELECT item_id, barcode, nama_item, jumlah::text, jumlah_di_gudang::text, minimum_jumlah::text, produsen
        FROM barang_jasa
        WHERE (jumlah + jumlah_di_gudang) < minimum_jumlah AND minimum_jumlah > 0
        ORDER BY (minimum_jumlah - (jumlah + jumlah_di_gudang)) DESC
        LIMIT 10
      `),
      query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM po_utama WHERE flag = 'N'`),
    ]);

    return NextResponse.json({
      kpi: {
        totalSku: Number(kpiBarang.rows[0]?.total_sku ?? 0),
        stokMenipis: Number(kpiBarang.rows[0]?.stok_menipis ?? 0),
        totalBs: Number(kpiBarang.rows[0]?.total_bs ?? 0),
        nilaiPersediaan: Number(kpiBarang.rows[0]?.nilai_persediaan ?? 0),
        trxHariIni: Number(kpiToday.rows[0]?.trx_count ?? 0),
        omzetHariIni: Number(kpiToday.rows[0]?.omzet ?? 0),
        itemTerjualHariIni: Number(kpiToday.rows[0]?.item_qty ?? 0),
        poPending: Number(poPending.rows[0]?.cnt ?? 0),
      },
      topItems: topItems.rows,
      recentTrx: recentTrx.rows,
      lowStock: lowStock.rows,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    return NextResponse.json({ error: 'Gagal memuat ringkasan dashboard.' }, { status: 500 });
  }
}
