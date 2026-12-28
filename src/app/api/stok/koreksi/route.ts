import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getPool, query } from '@/lib/db';
import { getSessionUser, hasRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  const where = q
    ? `WHERE (item_id ILIKE $1 OR barcode ILIKE $1 OR nama_item ILIKE $1 OR koreksi_oleh ILIKE $1 OR disetujui ILIKE $1)`
    : '';
  const params = q ? [`%${q}%`] : [];
  const res = await query(`SELECT * FROM koreksi_history ${where} ORDER BY nomor DESC LIMIT 150`, params);
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const rawItems: Array<{ item_id: string; koreksi: number; koreksi_gudang: number }> = Array.isArray(b.items)
    ? b.items
    : b.item_id
      ? [{ item_id: String(b.item_id), koreksi: Number(b.koreksi ?? 0), koreksi_gudang: Number(b.koreksi_gudang ?? 0) }]
      : [];

  const items = rawItems
    .map((it) => ({
      item_id: String(it.item_id || '').trim(),
      koreksi: Number(it.koreksi ?? 0),
      koreksi_gudang: Number(it.koreksi_gudang ?? 0),
    }))
    .filter((it) => it.item_id);

  if (items.length === 0) {
    return NextResponse.json({ error: 'Antrean koreksi kosong. Tambahkan minimal 1 barang.' }, { status: 400 });
  }

  // Otorisasi ADMIN sesuai AdminU.pas lPassKeyPress:
  // Wajib user yang sedang login ber-role ADMIN atau verifikasi ulang username+password ADMIN
  let approvedBy = '';
  const isCurrentAdmin = hasRole(user, ['ADMIN']);

  if (b.admin_username && b.admin_password) {
    const adminRes = await query<{ username: string; password_hash: string; role: string; is_active: boolean }>(
      `SELECT username, password_hash, role, is_active FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [String(b.admin_username).trim()]
    );
    const adminRow = adminRes.rows[0];
    if (!adminRow || !adminRow.is_active) {
      return NextResponse.json({ error: 'Nama dan / atau password otorisasi tidak cocok.' }, { status: 401 });
    }
    const ok = await bcrypt.compare(String(b.admin_password), adminRow.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Nama dan / atau password otorisasi tidak cocok.' }, { status: 401 });
    }
    if (adminRow.role.toUpperCase() !== 'ADMIN') {
      return NextResponse.json({ error: 'Anda tidak memiliki wewenang melakukan koreksi! (Wajib ADMIN)' }, { status: 403 });
    }
    approvedBy = adminRow.username;
  } else if (isCurrentAdmin) {
    approvedBy = String(b.disetujui || user.username).trim();
  } else {
    return NextResponse.json({ error: 'Koreksi stok wajib otorisasi user ADMIN.' }, { status: 403 });
  }

  const koreksiOleh = String(b.koreksi_oleh || user.username).trim();
  const disetujui = String(b.disetujui || approvedBy).trim();

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const now = new Date();
    const processed: Array<{
      item_id: string;
      barcode: string;
      nama_item: string;
      harga_beli: number;
      jumlah_lama: number;
      gudang_lama: number;
      koreksi: number;
      koreksi_gudang: number;
    }> = [];

    for (const reqItem of items) {
      const brg = await client.query<{
        item_id: string;
        barcode: string;
        nama_item: string;
        harga_beli: number;
        jumlah: number;
        jumlah_di_gudang: number;
      }>(
        `SELECT item_id, barcode, nama_item, harga_beli, jumlah, jumlah_di_gudang
         FROM barang_jasa WHERE UPPER(item_id) = UPPER($1) OR barcode = $1 LIMIT 1`,
        [reqItem.item_id]
      );
      const item = brg.rows[0];
      if (!item) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: `Barang "${reqItem.item_id}" tidak ditemukan.` }, { status: 404 });
      }

      await client.query(
        `INSERT INTO koreksi_history
         (item_id, barcode, nama_item, harga_beli, jumlah, jumlah_gudang, koreksi, koreksi_gudang, tanggal, disetujui, koreksi_oleh)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,$10)`,
        [
          item.item_id,
          item.barcode,
          item.nama_item,
          item.harga_beli,
          item.jumlah,
          item.jumlah_di_gudang,
          reqItem.koreksi,
          reqItem.koreksi_gudang,
          disetujui,
          koreksiOleh,
        ]
      );

      await client.query(
        `UPDATE barang_jasa SET jumlah = $1, jumlah_di_gudang = $2 WHERE item_id = $3`,
        [reqItem.koreksi, reqItem.koreksi_gudang, item.item_id]
      );

      processed.push({
        item_id: item.item_id,
        barcode: item.barcode,
        nama_item: item.nama_item,
        harga_beli: Number(item.harga_beli || 0),
        jumlah_lama: Number(item.jumlah || 0),
        gudang_lama: Number(item.jumlah_di_gudang || 0),
        koreksi: reqItem.koreksi,
        koreksi_gudang: reqItem.koreksi_gudang,
      });
    }

    await client.query('COMMIT');
    return NextResponse.json({
      ok: true,
      beritaAcara: {
        tanggal: now.toLocaleDateString('id-ID'),
        jam: now.toLocaleTimeString('id-ID', { hour12: false }),
        koreksi_oleh: koreksiOleh,
        disetujui,
        items: processed,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/stok/koreksi error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan koreksi stok.' }, { status: 500 });
  } finally {
    client.release();
  }
}
