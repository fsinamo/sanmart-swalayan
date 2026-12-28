import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

const ARAH_LABEL: Record<string, string> = {
  '0': 'MUTASI BARANG DARI GUDANG KE TOKO',
  '1': 'MUTASI BARANG DARI TOKO KE GUDANG',
  '2': 'MUTASI ETALASE KE GUDANG BS',
  '3': 'MUTASI GUDANG BS KE ETALASE',
};

function normalizeJenis(raw: string): string {
  const s = String(raw || '0').trim().toUpperCase();
  if (s === '0' || s === 'G2E') return '0';
  if (s === '1' || s === 'E2G') return '1';
  if (s === '2' || s === 'E2B') return '2';
  if (s === '3' || s === 'B2E') return '3';
  return '0';
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim();
  const jenis = (sp.get('jenis') || '').trim();

  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    where.push(`(item_id ILIKE $${idx} OR barcode ILIKE $${idx} OR nama_item ILIKE $${idx} OR diserahkan ILIKE $${idx} OR diterima ILIKE $${idx})`);
  }
  if (jenis !== '') {
    params.push(jenis);
    where.push(`jenis = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const res = await query(`SELECT * FROM mutasi_history ${whereSql} ORDER BY nomor DESC LIMIT 150`, params);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const jenis = normalizeJenis(b.jenis);
  const diserahkan = String(b.diserahkan || '').trim();
  const diterima = String(b.diterima || '').trim();
  const rawItems: Array<{ item_id: string; jumlah: number }> = Array.isArray(b.items)
    ? b.items
    : b.item_id
      ? [{ item_id: String(b.item_id), jumlah: Number(b.jumlah || 0) }]
      : [];

  const items = rawItems
    .map((it) => ({ item_id: String(it.item_id || '').trim(), jumlah: Number(it.jumlah || 0) }))
    .filter((it) => it.item_id && it.jumlah > 0);

  if (items.length === 0) {
    return NextResponse.json({ error: 'Antrean mutasi kosong. Tambahkan minimal 1 barang dengan jumlah > 0.' }, { status: 400 });
  }
  if (!diserahkan || !diterima) {
    return NextResponse.json({ error: 'Nama yang menyerahkan dan yang menerima barang wajib diisi.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const now = new Date();
    const jam = now.toLocaleTimeString('id-ID', { hour12: false });
    const tanggal = now.toLocaleDateString('id-ID');
    const processed: Array<{ item_id: string; barcode: string; nama_item: string; satuan: string; jumlah: number }> = [];

    for (const reqItem of items) {
      const brg = await client.query<{
        item_id: string;
        barcode: string;
        nama_item: string;
        satuan: string;
        jumlah: number;
        jumlah_di_gudang: number;
        bs: number;
      }>(
        `SELECT item_id, barcode, nama_item, satuan, jumlah, jumlah_di_gudang, bs
         FROM barang_jasa WHERE UPPER(item_id) = UPPER($1) OR barcode = $1 LIMIT 1`,
        [reqItem.item_id]
      );
      const item = brg.rows[0];
      if (!item) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: `Barang "${reqItem.item_id}" tidak ditemukan.` }, { status: 404 });
      }

      const qty = reqItem.jumlah;
      if (jenis === '0') {
        if (qty > Number(item.jumlah_di_gudang || 0)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: `Stok Gudang "${item.nama_item}" tidak mencukupi (tersedia ${item.jumlah_di_gudang}, diminta ${qty}).` }, { status: 400 });
        }
        await client.query(
          `UPDATE barang_jasa SET jumlah_di_gudang = jumlah_di_gudang - $1, jumlah = jumlah + $1 WHERE item_id = $2`,
          [qty, item.item_id]
        );
      } else if (jenis === '1') {
        if (qty > Number(item.jumlah || 0)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: `Stok Etalase "${item.nama_item}" tidak mencukupi (tersedia ${item.jumlah}, diminta ${qty}).` }, { status: 400 });
        }
        await client.query(
          `UPDATE barang_jasa SET jumlah = jumlah - $1, jumlah_di_gudang = jumlah_di_gudang + $1 WHERE item_id = $2`,
          [qty, item.item_id]
        );
      } else if (jenis === '2') {
        if (qty > Number(item.jumlah || 0)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: `Stok Etalase "${item.nama_item}" tidak mencukupi (tersedia ${item.jumlah}, diminta ${qty}).` }, { status: 400 });
        }
        await client.query(
          `UPDATE barang_jasa SET jumlah = jumlah - $1, bs = bs + $1 WHERE item_id = $2`,
          [qty, item.item_id]
        );
      } else if (jenis === '3') {
        if (qty > Number(item.bs || 0)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: `Stok BS "${item.nama_item}" tidak mencukupi (tersedia ${item.bs}, diminta ${qty}).` }, { status: 400 });
        }
        await client.query(
          `UPDATE barang_jasa SET jumlah = jumlah + $1, bs = bs - $1 WHERE item_id = $2`,
          [qty, item.item_id]
        );
      }

      await client.query(
        `INSERT INTO mutasi_history (item_id, barcode, nama_item, satuan, jumlah, tanggal, jam, diserahkan, diterima, jenis)
         VALUES ($1,$2,$3,$4,$5,NOW(),$6,$7,$8,$9)`,
        [item.item_id, item.barcode, item.nama_item, item.satuan, qty, jam, diserahkan, diterima, jenis]
      );

      processed.push({
        item_id: item.item_id,
        barcode: item.barcode,
        nama_item: item.nama_item,
        satuan: item.satuan,
        jumlah: qty,
      });
    }

    await client.query('COMMIT');
    return NextResponse.json({
      ok: true,
      bukti: {
        judul: ARAH_LABEL[jenis] || ARAH_LABEL['0'],
        jenis,
        tanggal,
        jam,
        diserahkan,
        diterima,
        items: processed,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/stok/mutasi error:', err);
    return NextResponse.json({ error: 'Gagal memproses mutasi stok.' }, { status: 500 });
  } finally {
    client.release();
  }
}
