import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const list = await query(
    `SELECT p.*, s.nama_perusahaan
     FROM pembelian_utama p
     LEFT JOIN pemasok s ON s.pemasok_id = p.pemasok_id
     ORDER BY p.nomor DESC
     LIMIT 100`
  );
  return NextResponse.json({ items: list.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const nomor_faktur = String(b.nomor_faktur || '').trim();
  const pemasok_id = String(b.pemasok_id || '').trim();
  const tgl_jatuh_tempo = String(b.tgl_jatuh_tempo || todayISO());
  const target = b.target === 'GUDANG' ? 'GUDANG' : 'ETALASE';
  const po_id = b.po_id ? String(b.po_id).trim() : null;
  const items = Array.isArray(b.items) ? b.items : [];

  if (!nomor_faktur || !pemasok_id || items.length === 0) {
    return NextResponse.json({ error: 'No. faktur, supplier, dan item pembelian wajib diisi.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const cntRes = await client.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM pembelian_utama');
    const pembelianId = `PR${String(Number(cntRes.rows[0]?.cnt ?? 0) + 1).padStart(8, '0')}`;
    const today = todayISO();

    let totalRupiah = 0;
    for (const it of items) {
      const qty = Number(it.jumlah || 0);
      const hb = Number(it.harga_beli || 0);
      const hj = Number(it.harga_jual || 0);
      const hjm = Number(it.harga_jual_minimal || hj);
      const sub = qty * hb;
      totalRupiah += sub;

      const stokCol = target === 'GUDANG' ? 'jumlah_di_gudang' : 'jumlah';
      await client.query(
        `UPDATE barang_jasa
         SET ${stokCol} = ${stokCol} + $1, harga_beli = $2, harga_jual = $3, harga_jual_minimal = $4, hbavg = $5
         WHERE item_id = $6`,
        [qty, hb, hj, hjm, Number(it.hbavg || hb), it.item_id]
      );

      await client.query(
        `INSERT INTO pembelian_detail (pembelian_id, item_id, pemasok_id, tgl_pembelian, jumlah, harga_beli, harga_jual, harga_jual_minimal, hbavg, total_harga)
         VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10)`,
        [pembelianId, it.item_id, pemasok_id, today, qty, hb, hj, hjm, Number(it.hbavg || hb), sub]
      );
    }

    if (po_id) {
      await client.query(`UPDATE po_utama SET flag = 'Y' WHERE pembelian_id = $1`, [po_id]);
      await client.query(`UPDATE po_detail SET flag = 'Y' WHERE pembelian_id = $1`, [po_id]);
    }

    await client.query(
      `INSERT INTO pembelian_utama (pembelian_id, nomor_faktur, tgl_jatuh_tempo_faktur, pemasok_id, tgl_pembelian, total_rupiah, status_pembayaran)
       VALUES ($1,$2,$3::date,$4,$5::date,$6,'BELUM')`,
      [pembelianId, nomor_faktur, tgl_jatuh_tempo, pemasok_id, today, totalRupiah]
    );

    await client.query('COMMIT');
    return NextResponse.json({ pembelian_id: pembelianId, total_rupiah: totalRupiah }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/pembelian error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan pembelian.' }, { status: 500 });
  } finally {
    client.release();
  }
}
