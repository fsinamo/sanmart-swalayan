import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { todayISO } from '@/lib/format';

interface CartItem {
  item_id: string;
  nama_item: string;
  qty: number;
  harga_beli: number;
  harga_jual: number;
  disc: number;
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const items: CartItem[] = Array.isArray(body.items) ? body.items : [];
  const bayar = Number(body.bayar || 0);
  const metode_bayar = String(body.metode_bayar || 'Tunai');
  const supervisor = body.supervisor ? String(body.supervisor) : null;

  if (items.length === 0) {
    return NextResponse.json({ error: 'Keranjang belanja masih kosong.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const today = todayISO();
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour12: false });

    const seqRes = await client.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM transaksi_utama WHERE employee_id = $1 AND tgl_transaksi = $2`,
      [user.username, today]
    );
    const nextNo = Number(seqRes.rows[0]?.cnt ?? 0) + 1;
    const transaksiId = `${today.replace(/-/g, '')}-${user.username.slice(0, 4).toUpperCase()}-${String(nextNo).padStart(4, '0')}`;

    let subtotal = 0;
    let totalDisc = 0;
    let totalHarga = 0;

    for (const item of items) {
      const qty = Number(item.qty);
      const hj = Number(item.harga_jual);
      const disc = Number(item.disc || 0);
      const gross = qty * hj;
      const net = gross - disc;
      subtotal += gross;
      totalDisc += disc;
      totalHarga += net;

      await client.query(
        `INSERT INTO transaksi_detail (
          transaksi_id, item_id, nama_item, tgl_transaksi, jumlah, harga_beli, harga_jual, total, disc, total_harga, kasir, waktu
        ) VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [transaksiId, item.item_id, item.nama_item, today, qty, Number(item.harga_beli || 0), hj, gross, disc, net, user.username, nowTime]
      );

      await client.query(
        `UPDATE barang_jasa SET jumlah = jumlah - $1 WHERE item_id = $2`,
        [qty, item.item_id]
      );

      if (qty < 0 && supervisor) {
        await client.query(
          `INSERT INTO catatan_retur (transaksi_id, diretur_oleh, tanggal_retur, waktu_retur)
           VALUES ($1,$2,$3,$4)`,
          [transaksiId, supervisor, today, nowTime]
        );
      }
    }

    const kembalian = Math.max(0, bayar - totalHarga);
    await client.query(
      `INSERT INTO transaksi_utama (
        transaksi_id, employee_id, tgl_transaksi, total_rupiah, bayar, sisa, metode_bayar, status, waktu
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8)`,
      [transaksiId, user.username, today, totalHarga, bayar, kembalian, metode_bayar, nowTime]
    );

    await client.query('COMMIT');
    return NextResponse.json({
      transaksi_id: transaksiId,
      kasir: user.username,
      tgl_transaksi: today,
      waktu: nowTime,
      subtotal,
      total_disc: totalDisc,
      total_harga: totalHarga,
      bayar,
      kembalian,
      metode_bayar,
      items,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Checkout error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan transaksi kasir.' }, { status: 500 });
  } finally {
    client.release();
  }
}
