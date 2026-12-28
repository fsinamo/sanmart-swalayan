import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser, hasRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') || '').trim();
    const jenis = (sp.get('jenis') || '').trim();
    const produsen = (sp.get('produsen') || '').trim();
    const lowStock = sp.get('low_stock') === '1';
    const hasBs = sp.get('has_bs') === '1';
    const exactCode = (sp.get('exact') || '').trim();
    const page = Math.max(1, Number(sp.get('page') || 1));
    const limit = Math.min(200, Math.max(10, Number(sp.get('limit') || 50)));
    const offset = (page - 1) * limit;

    if (exactCode) {
      const exactRes = await query(
        `SELECT * FROM barang_jasa WHERE barcode = $1 OR UPPER(item_id) = UPPER($1) LIMIT 1`,
        [exactCode]
      );
      return NextResponse.json({ items: exactRes.rows, total: exactRes.rows.length, page: 1, limit: 1 });
    }

    const where: string[] = [];
    const params: unknown[] = [];

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      where.push(`(item_id ILIKE $${idx} OR barcode ILIKE $${idx} OR nama_item ILIKE $${idx})`);
    }
    if (jenis) {
      params.push(jenis);
      where.push(`jenis = $${params.length}`);
    }
    if (produsen) {
      params.push(produsen);
      where.push(`produsen = $${params.length}`);
    }
    if (lowStock) {
      where.push(`(jumlah + jumlah_di_gudang) < minimum_jumlah AND minimum_jumlah > 0`);
    }
    if (hasBs) {
      where.push(`bs > 0`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRes = await query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM barang_jasa ${whereSql}`, params);
    const total = Number(countRes.rows[0]?.cnt ?? 0);

    params.push(limit, offset);
    const dataRes = await query(
      `SELECT nomor, item_id, barcode, nama_item, satuan, jenis, jumlah, jumlah_di_gudang, minimum_jumlah,
              harga_beli, harga_jual, harga_jual_minimal, produsen, lokasi, hbavg, bs, jumlah2, harga2
       FROM barang_jasa ${whereSql}
       ORDER BY nama_item ASC NULLS LAST, item_id ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return NextResponse.json({ items: dataRes.rows, total, page, limit });
  } catch (err) {
    console.error('GET /api/barang error:', err);
    return NextResponse.json({ error: 'Gagal memuat data barang.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasRole(user, ['ADMIN'])) {
    return NextResponse.json({ error: 'Hanya user ADMIN yang dapat menambah data Barang & Jasa.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const item_id = String(body.item_id || '').trim();
    const nama_item = String(body.nama_item || '').trim();
    if (!item_id || !nama_item) {
      return NextResponse.json({ error: 'Kode Item dan Nama Barang wajib diisi.' }, { status: 400 });
    }

    const dup = await query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM barang_jasa WHERE UPPER(item_id) = UPPER($1)', [item_id]);
    if (Number(dup.rows[0]?.cnt ?? 0) > 0) {
      return NextResponse.json({ error: `Kode Barang ${item_id} sudah digunakan.` }, { status: 409 });
    }

    const res = await query(
      `INSERT INTO barang_jasa (
        item_id, barcode, nama_item, satuan, jenis, jumlah, jumlah_di_gudang, minimum_jumlah,
        harga_beli, harga_jual, harga_jual_minimal, produsen, lokasi, hbavg, bs, jumlah2, harga2
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      RETURNING *`,
      [
        item_id,
        String(body.barcode || '').trim(),
        nama_item,
        String(body.satuan || 'PCS').trim(),
        String(body.jenis || '').trim(),
        Number(body.jumlah || 0),
        Number(body.jumlah_di_gudang || 0),
        Number(body.minimum_jumlah || 0),
        Number(body.harga_beli || 0),
        Number(body.harga_jual || 0),
        Number(body.harga_jual_minimal || body.harga_jual || 0),
        String(body.produsen || '').trim(),
        String(body.lokasi || '').trim(),
        Number(body.hbavg || body.harga_beli || 0),
        Number(body.bs || 0),
        Number(body.jumlah2 || 0),
        Number(body.harga2 || 0),
      ]
    );
    return NextResponse.json({ item: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('POST /api/barang error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data barang.' }, { status: 500 });
  }
}
