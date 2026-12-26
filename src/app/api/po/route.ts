import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const action = req.nextUrl.searchParams.get('action');
  const pemasok_id = req.nextUrl.searchParams.get('pemasok_id') || '';
  const po_id = req.nextUrl.searchParams.get('po_id') || '';

  if (action === 'suggest' && pemasok_id) {
    const items = await query(
      `SELECT item_id, barcode, nama_item, jumlah AS ex_eta, jumlah_di_gudang AS ex_gud,
              minimum_jumlah, harga_beli, harga_jual, harga_jual_minimal, hbavg,
              GREATEST(1, minimum_jumlah - (jumlah + jumlah_di_gudang)) AS qty_order
       FROM barang_jasa
       WHERE produsen = $1 AND (jumlah + jumlah_di_gudang) < minimum_jumlah AND minimum_jumlah > 0
       ORDER BY nama_item ASC`,
      [pemasok_id]
    );
    return NextResponse.json({ items: items.rows });
  }

  if (po_id) {
    const detail = await query(
      `SELECT d.*, b.nama_item, b.satuan
       FROM po_detail d
       LEFT JOIN barang_jasa b ON b.item_id = d.item_id
       WHERE d.pembelian_id = $1
       ORDER BY d.nomor ASC`,
      [po_id]
    );
    return NextResponse.json({ items: detail.rows });
  }

  const list = await query(
    `SELECT p.*, s.nama_perusahaan
     FROM po_utama p
     LEFT JOIN pemasok s ON s.pemasok_id = p.pemasok_id
     ORDER BY p.nomor DESC
     LIMIT 100`
  );
  return NextResponse.json({ items: list.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const pemasok_id = String(body.pemasok_id || '').trim();
  const items = Array.isArray(body.items) ? body.items : [];
  if (!pemasok_id || items.length === 0) {
    return NextResponse.json({ error: 'Supplier dan daftar item PO wajib diisi.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const cntRes = await client.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM po_utama');
    const poId = `PO${String(Number(cntRes.rows[0]?.cnt ?? 0) + 1).padStart(8, '0')}`;
    const today = todayISO();

    let totalHarga = 0;
    for (const it of items) {
      const qty = Number(it.qty_order || it.jumlah || 0);
      const hb = Number(it.harga_beli || 0);
      const sub = qty * hb;
      totalHarga += sub;
      await client.query(
        `INSERT INTO po_detail (pembelian_id, item_id, pemasok_id, tgl_pembelian, jumlah, harga_beli, harga_jual, harga_jual_minimal, hbavg, total_harga, flag)
         VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,'N')`,
        [poId, it.item_id, pemasok_id, today, qty, hb, Number(it.harga_jual || 0), Number(it.harga_jual_minimal || it.harga_jual || 0), Number(it.hbavg || hb), sub]
      );
    }

    await client.query(
      `INSERT INTO po_utama (pembelian_id, pemasok_id, tgl_pembelian, total_harga, flag)
       VALUES ($1,$2,$3::date,$4,'N')`,
      [poId, pemasok_id, today, totalHarga]
    );

    await client.query('COMMIT');
    return NextResponse.json({ po_id: poId, total_harga: totalHarga }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/po error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan pesanan barang (PO).' }, { status: 500 });
  } finally {
    client.release();
  }
}
