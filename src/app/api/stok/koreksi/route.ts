import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await query(`SELECT * FROM koreksi_history ORDER BY nomor DESC LIMIT 100`);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const item_id = String(b.item_id || '').trim();
  const koreksi = Number(b.koreksi ?? 0);
  const koreksi_gudang = Number(b.koreksi_gudang ?? 0);
  const disetujui = String(b.disetujui || user.username);

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const brg = await client.query<{ item_id: string; barcode: string; nama_item: string; harga_beli: number; jumlah: number; jumlah_di_gudang: number }>(
      `SELECT item_id, barcode, nama_item, harga_beli, jumlah, jumlah_di_gudang FROM barang_jasa WHERE item_id = $1 LIMIT 1`,
      [item_id]
    );
    const item = brg.rows[0];
    if (!item) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    }

    await client.query(
      `INSERT INTO koreksi_history (item_id, barcode, nama_item, harga_beli, jumlah, jumlah_gudang, koreksi, koreksi_gudang, tanggal, disetujui, koreksi_oleh)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,$10)`,
      [item.item_id, item.barcode, item.nama_item, item.harga_beli, item.jumlah, item.jumlah_di_gudang, koreksi, koreksi_gudang, disetujui, user.username]
    );

    await client.query(
      `UPDATE barang_jasa SET jumlah = $1, jumlah_di_gudang = $2 WHERE item_id = $3`,
      [koreksi, koreksi_gudang, item.item_id]
    );

    await client.query('COMMIT');
    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/stok/koreksi error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan koreksi stok.' }, { status: 500 });
  } finally {
    client.release();
  }
}
