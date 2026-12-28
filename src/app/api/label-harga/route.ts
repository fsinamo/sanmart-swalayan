import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

async function ensureTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS label_harga_temp (
      id SERIAL PRIMARY KEY,
      item_id VARCHAR(20) NOT NULL,
      barcode VARCHAR(30) DEFAULT '',
      nama_item VARCHAR(120) NOT NULL,
      harga_jual NUMERIC(15,2) NOT NULL DEFAULT 0,
      qty_copy INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();
  const res = await query(`SELECT * FROM label_harga_temp ORDER BY id ASC`);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();

  const b = await req.json();
  const code = String(b.item_id || b.code || '').trim();
  const qty = Math.max(1, Number(b.qty_copy || 1));

  if (!code) {
    return NextResponse.json({ error: 'Kode item atau barcode wajib diisi.' }, { status: 400 });
  }

  const brg = await query<{ item_id: string; barcode: string; nama_item: string; harga_jual: number }>(
    `SELECT item_id, barcode, nama_item, harga_jual FROM barang_jasa
     WHERE UPPER(item_id) = UPPER($1) OR barcode = $1 LIMIT 1`,
    [code]
  );
  const item = brg.rows[0];
  if (!item) {
    return NextResponse.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
  }

  const existing = await query<{ id: number; qty_copy: number }>(
    `SELECT id, qty_copy FROM label_harga_temp WHERE UPPER(item_id) = UPPER($1) LIMIT 1`,
    [item.item_id]
  );
  if (existing.rows[0]) {
    await query(
      `UPDATE label_harga_temp SET qty_copy = qty_copy + $1, harga_jual = $2, barcode = $3, nama_item = $4 WHERE id = $5`,
      [qty, item.harga_jual, item.barcode || '', item.nama_item, existing.rows[0].id]
    );
  } else {
    await query(
      `INSERT INTO label_harga_temp (item_id, barcode, nama_item, harga_jual, qty_copy) VALUES ($1,$2,$3,$4,$5)`,
      [item.item_id, item.barcode || '', item.nama_item, item.harga_jual, qty]
    );
  }

  const res = await query(`SELECT * FROM label_harga_temp ORDER BY id ASC`);
  return NextResponse.json({ items: res.rows });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();

  const b = await req.json();
  const id = Number(b.id);
  const qty = Math.max(1, Number(b.qty_copy || 1));
  await query(`UPDATE label_harga_temp SET qty_copy = $1 WHERE id = $2`, [qty, id]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();

  const sp = req.nextUrl.searchParams;
  if (sp.get('clear') === '1') {
    await query(`DELETE FROM label_harga_temp`);
    return NextResponse.json({ ok: true });
  }
  const id = Number(sp.get('id'));
  if (id) {
    await query(`DELETE FROM label_harga_temp WHERE id = $1`, [id]);
  }
  return NextResponse.json({ ok: true });
}
