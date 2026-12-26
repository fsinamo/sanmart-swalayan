import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await query(`SELECT * FROM mutasi_history ORDER BY nomor DESC LIMIT 100`);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const item_id = String(b.item_id || '').trim();
  const qty = Number(b.jumlah || 0);
  const jenis = String(b.jenis || 'G2E'); // G2E = Gudang->Etalase, E2G = Etalase->Gudang, E2B = Etalase->BS, G2B = Gudang->BS

  if (!item_id || qty <= 0) {
    return NextResponse.json({ error: 'Item dan jumlah mutasi (> 0) wajib diisi.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const brg = await client.query<{ item_id: string; barcode: string; nama_item: string; satuan: string; jumlah: number; jumlah_di_gudang: number }>(
      `SELECT item_id, barcode, nama_item, satuan, jumlah, jumlah_di_gudang FROM barang_jasa WHERE item_id = $1 LIMIT 1`,
      [item_id]
    );
    const item = brg.rows[0];
    if (!item) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    }

    if (jenis === 'G2E') {
      await client.query(`UPDATE barang_jasa SET jumlah_di_gudang = jumlah_di_gudang - $1, jumlah = jumlah + $1 WHERE item_id = $2`, [qty, item_id]);
    } else if (jenis === 'E2G') {
      await client.query(`UPDATE barang_jasa SET jumlah = jumlah - $1, jumlah_di_gudang = jumlah_di_gudang + $1 WHERE item_id = $2`, [qty, item_id]);
    } else if (jenis === 'E2B') {
      await client.query(`UPDATE barang_jasa SET jumlah = jumlah - $1, bs = bs + $1 WHERE item_id = $2`, [qty, item_id]);
    } else if (jenis === 'G2B') {
      await client.query(`UPDATE barang_jasa SET jumlah_di_gudang = jumlah_di_gudang - $1, bs = bs + $1 WHERE item_id = $2`, [qty, item_id]);
    }

    const jam = new Date().toLocaleTimeString('id-ID', { hour12: false });
    await client.query(
      `INSERT INTO mutasi_history (item_id, barcode, nama_item, satuan, jumlah, tanggal, jam, diserahkan, diterima, jenis)
       VALUES ($1,$2,$3,$4,$5,NOW(),$6,$7,$8,$9)`,
      [item.item_id, item.barcode, item.nama_item, item.satuan, qty, jam, String(b.diserahkan || user.username), String(b.diterima || user.username), jenis.slice(0, 1)]
    );

    await client.query('COMMIT');
    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/stok/mutasi error:', err);
    return NextResponse.json({ error: 'Gagal memproses mutasi stok.' }, { status: 500 });
  } finally {
    client.release();
  }
}
