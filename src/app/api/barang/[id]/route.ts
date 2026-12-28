import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser, hasRole } from '@/lib/auth';

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasRole(user, ['ADMIN'])) {
    return NextResponse.json({ error: 'Hanya user ADMIN yang dapat mengubah data Barang & Jasa.' }, { status: 403 });
  }

  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const res = await query(
      `UPDATE barang_jasa SET
        barcode = COALESCE($1, barcode),
        nama_item = COALESCE($2, nama_item),
        satuan = COALESCE($3, satuan),
        jenis = COALESCE($4, jenis),
        jumlah = COALESCE($5, jumlah),
        jumlah_di_gudang = COALESCE($6, jumlah_di_gudang),
        minimum_jumlah = COALESCE($7, minimum_jumlah),
        harga_beli = COALESCE($8, harga_beli),
        harga_jual = COALESCE($9, harga_jual),
        harga_jual_minimal = COALESCE($10, harga_jual_minimal),
        produsen = COALESCE($11, produsen),
        lokasi = COALESCE($12, lokasi),
        bs = COALESCE($13, bs),
        jumlah2 = COALESCE($14, jumlah2),
        harga2 = COALESCE($15, harga2)
       WHERE nomor = $16
       RETURNING *`,
      [
        body.barcode ?? null,
        body.nama_item ?? null,
        body.satuan ?? null,
        body.jenis ?? null,
        body.jumlah !== undefined ? Number(body.jumlah) : null,
        body.jumlah_di_gudang !== undefined ? Number(body.jumlah_di_gudang) : null,
        body.minimum_jumlah !== undefined ? Number(body.minimum_jumlah) : null,
        body.harga_beli !== undefined ? Number(body.harga_beli) : null,
        body.harga_jual !== undefined ? Number(body.harga_jual) : null,
        body.harga_jual_minimal !== undefined ? Number(body.harga_jual_minimal) : null,
        body.produsen ?? null,
        body.lokasi ?? null,
        body.bs !== undefined ? Number(body.bs) : null,
        body.jumlah2 !== undefined ? Number(body.jumlah2) : null,
        body.harga2 !== undefined ? Number(body.harga2) : null,
        Number(id),
      ]
    );
    if (!res.rows[0]) return NextResponse.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    return NextResponse.json({ item: res.rows[0] });
  } catch (err) {
    console.error('PATCH /api/barang/[id] error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data barang.' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasRole(user, ['ADMIN'])) {
    return NextResponse.json({ error: 'Hanya user ADMIN yang dapat menghapus data Barang & Jasa.' }, { status: 403 });
  }
  try {
    const { id } = await ctx.params;
    await query('DELETE FROM barang_jasa WHERE nomor = $1', [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/barang/[id] error:', err);
    return NextResponse.json({ error: 'Gagal menghapus barang.' }, { status: 500 });
  }
}
