import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const list = await query(`SELECT * FROM retur_pembelian ORDER BY nomor DESC LIMIT 100`);
  return NextResponse.json({ items: list.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const produsen = String(b.produsen || '').trim();
  const items = Array.isArray(b.items) ? b.items : [];
  if (!produsen || items.length === 0) {
    return NextResponse.json({ error: 'Supplier dan daftar item retur wajib diisi.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const cntRes = await client.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM retur_pembelian');
    const nomorFaktur = `RET${String(Number(cntRes.rows[0]?.cnt ?? 0) + 1).padStart(8, '0')}`;
    const today = todayISO();

    let totalRetur = 0;
    for (const it of items) {
      const qty = Number(it.qty || 0);
      const hb = Number(it.harga_beli || 0);
      totalRetur += qty * hb;
      await client.query(
        `INSERT INTO retur_pembelian_detail (nomor_faktur, tanggal, produsen, item_id, harga_beli, harga_jual, total_retur)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [nomorFaktur, today, produsen, it.item_id, hb, Number(it.harga_jual || 0), qty]
      );
      await client.query(`UPDATE barang_jasa SET bs = GREATEST(0, bs - $1) WHERE item_id = $2`, [qty, it.item_id]);
    }

    await client.query(
      `INSERT INTO retur_pembelian (nomor_faktur, tanggal, produsen, total_retur)
       VALUES ($1,$2,$3,$4)`,
      [nomorFaktur, today, produsen, totalRetur]
    );

    await client.query('COMMIT');
    return NextResponse.json({ nomor_faktur: nomorFaktur, total_retur: totalRetur }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/retur-pembelian error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan retur pembelian.' }, { status: 500 });
  } finally {
    client.release();
  }
}
