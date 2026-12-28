import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser, hasRole } from '@/lib/auth';

async function ensureTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS stock_opname_temp (
      id SERIAL PRIMARY KEY,
      item_id VARCHAR(20) NOT NULL,
      barcode VARCHAR(30) DEFAULT '',
      nama_item VARCHAR(120) NOT NULL,
      jumlah_asal NUMERIC(15,2) NOT NULL DEFAULT 0,
      jumlah NUMERIC(15,2) NOT NULL DEFAULT 0,
      variance NUMERIC(15,2) NOT NULL DEFAULT 0,
      sudah_hitung BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();

  const sp = req.nextUrl.searchParams;
  if (sp.get('history') === '1') {
    const hist = await query(
      `SELECT nomor, item_id, barcode, nama_item, jumlah_asal, jumlah, variance, lokasi, tanggal, petugas
       FROM stock_opname_history ORDER BY nomor DESC LIMIT 200`
    );
    return NextResponse.json({ history: hist.rows });
  }

  const q = (sp.get('q') || '').trim();
  const diffOnly = sp.get('diff') === '1';
  const countedOnly = sp.get('counted') === '1';

  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    where.push(`(item_id ILIKE $${idx} OR barcode ILIKE $${idx} OR nama_item ILIKE $${idx})`);
  }
  if (diffOnly) {
    where.push(`(jumlah_asal - jumlah) <> 0`);
  }
  if (countedOnly) {
    where.push(`sudah_hitung = TRUE`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const summaryRes = await query<{ total_sku: string; sudah_hitung: string; ada_selisih: string }>(`
    SELECT
      COUNT(*)::text AS total_sku,
      COUNT(*) FILTER (WHERE sudah_hitung = TRUE)::text AS sudah_hitung,
      COUNT(*) FILTER (WHERE sudah_hitung = TRUE AND (jumlah_asal - jumlah) <> 0)::text AS ada_selisih
    FROM stock_opname_temp
  `);
  const rows = await query(
    `SELECT * FROM stock_opname_temp ${whereSql} ORDER BY sudah_hitung DESC, nama_item ASC LIMIT 200`,
    params
  );

  return NextResponse.json({
    summary: {
      total_sku: Number(summaryRes.rows[0]?.total_sku || 0),
      sudah_hitung: Number(summaryRes.rows[0]?.sudah_hitung || 0),
      ada_selisih: Number(summaryRes.rows[0]?.ada_selisih || 0),
    },
    items: rows.rows,
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await ensureTable();

  const b = await req.json();
  const action = String(b.action || '');

  if (action === 'start') {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM stock_opname_temp`);
      await client.query(`
        INSERT INTO stock_opname_temp (item_id, barcode, nama_item, jumlah_asal, jumlah, variance, sudah_hitung)
        SELECT item_id, COALESCE(barcode, ''), COALESCE(nama_item, ''), COALESCE(jumlah, 0), 0, 0, FALSE
        FROM barang_jasa
        ORDER BY nama_item ASC NULLS LAST, item_id ASC
      `);
      await client.query('COMMIT');
      const cnt = await query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM stock_opname_temp`);
      return NextResponse.json({ ok: true, total_sku: Number(cnt.rows[0]?.cnt || 0) });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('stock-opname start error:', err);
      return NextResponse.json({ error: 'Gagal memulai sesi stock opname.' }, { status: 500 });
    } finally {
      client.release();
    }
  }

  if (action === 'count') {
    const code = String(b.code || b.item_id || '').trim();
    const jumlah = Number(b.jumlah ?? 0);
    if (!code) return NextResponse.json({ error: 'Kode barang atau barcode wajib diisi.' }, { status: 400 });

    const res = await query(
      `UPDATE stock_opname_temp
       SET jumlah = $1, variance = (jumlah_asal - $1), sudah_hitung = TRUE, updated_at = NOW()
       WHERE UPPER(item_id) = UPPER($2) OR barcode = $2
       RETURNING *`,
      [jumlah, code]
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: 'Kode barang tidak ada dalam sesi stock opname aktif.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, item: res.rows[0] });
  }

  if (action === 'finalize') {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE stock_opname_temp SET variance = (jumlah_asal - jumlah)`);
      const countedRes = await client.query(`SELECT * FROM stock_opname_temp WHERE sudah_hitung = TRUE ORDER BY nama_item ASC`);
      const rows = countedRes.rows;

      if (rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Belum ada barang yang dihitung pada sesi ini.' }, { status: 400 });
      }

      await client.query(
        `INSERT INTO stock_opname_history (item_id, barcode, nama_item, jumlah_asal, jumlah, variance, lokasi, tanggal, petugas)
         SELECT item_id, barcode, nama_item, jumlah_asal, jumlah, variance, 'ETALASE', NOW(), $1
         FROM stock_opname_temp
         WHERE sudah_hitung = TRUE`,
        [user.username]
      );
      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        laporan: {
          tanggal: new Date().toLocaleDateString('id-ID'),
          petugas: user.username,
          items: rows,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('stock-opname finalize error:', err);
      return NextResponse.json({ error: 'Gagal menyimpan riwayat stock opname.' }, { status: 500 });
    } finally {
      client.release();
    }
  }

  if (action === 'apply_stock') {
    if (!hasRole(user, ['ADMIN'])) {
      return NextResponse.json({ error: 'Hanya user ADMIN yang dapat memperbarui stok master barang dari hasil Stock Opname.' }, { status: 403 });
    }
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      const upd = await client.query(`
        UPDATE barang_jasa b
        SET jumlah = s.jumlah
        FROM stock_opname_temp s
        WHERE b.item_id = s.item_id AND s.sudah_hitung = TRUE
      `);
      await client.query('COMMIT');
      return NextResponse.json({ ok: true, updated_count: upd.rowCount || 0 });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('stock-opname apply_stock error:', err);
      return NextResponse.json({ error: 'Gagal memperbarui stok master barang.' }, { status: 500 });
    } finally {
      client.release();
    }
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
}
