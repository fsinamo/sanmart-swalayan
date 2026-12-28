'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Plus, Search, Trash2, Edit2, Lock } from 'lucide-react';

type Tab = 'barang' | 'jenis' | 'pemasok' | 'pelanggan';

export default function MasterPage() {
  const [tab, setTab] = useState<Tab>('barang');
  const [userRole, setUserRole] = useState<string>('');
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [barang, setBarang] = useState<any[]>([]);
  const [totalBarang, setTotalBarang] = useState(0);
  const [jenis, setJenis] = useState<any[]>([]);
  const [pemasok, setPemasok] = useState<any[]>([]);
  const [pelanggan, setPelanggan] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [formBarang, setFormBarang] = useState<any>(null);
  const [newJenis, setNewJenis] = useState({ kd_jenis_barang: '', keterangan: '' });
  const [newSup, setNewSup] = useState({ pemasok_id: '', nama_perusahaan: '', nama_sales: '', alamat: '', telp1: '' });
  const [newPel, setNewPel] = useState({ pelanggan_id: '', nama_pelanggan: '', alamat: '', telp1: '' });

  const isAdmin = userRole.toUpperCase() === 'ADMIN';

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => { if (d?.user?.role) setUserRole(d.user.role); })
      .catch(() => {});
  }, []);

  async function loadBarang() {
    const r = await fetch(`/api/barang?q=${encodeURIComponent(q)}&low_stock=${lowOnly ? '1' : '0'}&limit=60`);
    const d = await r.json();
    setBarang(d.items || []);
    setTotalBarang(d.total || 0);
  }
  async function loadJenis() {
    const r = await fetch('/api/jenis');
    setJenis((await r.json()).items || []);
  }
  async function loadPemasok() {
    const r = await fetch(`/api/pemasok?q=${encodeURIComponent(q)}`);
    setPemasok((await r.json()).items || []);
  }
  async function loadPelanggan() {
    const r = await fetch('/api/pelanggan');
    setPelanggan((await r.json()).items || []);
  }

  useEffect(() => {
    if (tab === 'barang') loadBarang();
    if (tab === 'jenis') loadJenis();
    if (tab === 'pemasok') loadPemasok();
    if (tab === 'pelanggan') loadPelanggan();
  }, [tab, lowOnly]);

  async function saveBarang(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) { setErr('Hanya user ADMIN yang dapat menyimpan perubahan Barang & Jasa.'); return; }
    setErr(''); setMsg('');
    const isEdit = Boolean(formBarang?.nomor);
    const r = await fetch(isEdit ? `/api/barang/${formBarang.nomor}` : '/api/barang', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formBarang),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error || 'Gagal menyimpan barang.'); return; }
    setMsg(isEdit ? 'Data barang diperbarui.' : 'Barang baru ditambahkan.');
    setFormBarang(null);
    loadBarang();
  }

  async function addJenis(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    const r = await fetch('/api/jenis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newJenis) });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setNewJenis({ kd_jenis_barang: '', keterangan: '' });
    setMsg('Jenis barang ditambahkan.');
    loadJenis();
  }

  async function addSup(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    const r = await fetch('/api/pemasok', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newSup) });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setNewSup({ pemasok_id: '', nama_perusahaan: '', nama_sales: '', alamat: '', telp1: '' });
    setMsg('Pemasok ditambahkan.');
    loadPemasok();
  }

  async function addPel(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    const r = await fetch('/api/pelanggan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newPel) });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setNewPel({ pelanggan_id: '', nama_pelanggan: '', alamat: '', telp1: '' });
    setMsg('Pelanggan ditambahkan.');
    loadPelanggan();
  }

  return (
    <AppShell title="Master Data">
      <div className="flex flex-wrap gap-2 mb-5">
        {([
          ['barang', 'Barang & Jasa'],
          ['jenis', 'Jenis Barang'],
          ['pemasok', 'Pemasok / Supplier'],
          ['pelanggan', 'Pelanggan'],
        ] as Array<[Tab, string]>).map(([id, label]) => (
          <button
            key={id}
            onClick={() => { setTab(id); setQ(''); setMsg(''); setErr(''); }}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
              tab === id ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

      {tab === 'barang' && (
        <div className="space-y-4">
          {!isAdmin && userRole && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span><b>Mode Lihat Saja:</b> Penambahan dan perubahan data Barang &amp; Jasa dikunci khusus untuk user <b>ADMIN</b>.</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-2 items-center flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadBarang()}
                  placeholder="Cari kode, barcode, atau nama..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>
              <button onClick={loadBarang} className="px-3.5 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium">Cari</button>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 ml-2">
                <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
                Stok Menipis Saja
              </label>
            </div>
            {isAdmin ? (
              <button
                onClick={() => setFormBarang({ item_id: '', barcode: '', nama_item: '', satuan: 'PCS', jenis: '', jumlah: 0, jumlah_di_gudang: 0, minimum_jumlah: 0, harga_beli: 0, harga_jual: 0, harga_jual_minimal: 0, produsen: '', lokasi: '', jumlah2: 0, harga2: 0 })}
                className="px-3.5 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah Barang
              </button>
            ) : (
              <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-medium inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Editing Terkunci
              </span>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 text-xs text-slate-500 border-b">Menampilkan {barang.length} dari {formatNumber(totalBarang)} SKU</div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Kode / Barcode</th>
                    <th className="py-2.5 px-3 text-left">Nama Barang</th>
                    <th className="py-2.5 px-2 text-left">Jenis</th>
                    <th className="py-2.5 px-2 text-right">Etalase</th>
                    <th className="py-2.5 px-2 text-right">Gudang</th>
                    <th className="py-2.5 px-2 text-right">Min</th>
                    <th className="py-2.5 px-2 text-right">H. Beli</th>
                    <th className="py-2.5 px-3 text-right">H. Jual</th>
                    <th className="py-2.5 px-2 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {barang.map((it) => (
                    <tr key={it.nomor} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono">{it.item_id}<div className="text-[10px] text-slate-400">{it.barcode}</div></td>
                      <td className="py-2 px-3 font-medium text-slate-900">{it.nama_item}</td>
                      <td className="py-2 px-2 text-slate-500">{it.jenis}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.jumlah)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.jumlah_di_gudang)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.minimum_jumlah)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatRupiah(it.harga_beli)}</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatRupiah(it.harga_jual)}</td>
                      <td className="py-2 px-2 text-center">
                        {isAdmin ? (
                          <button onClick={() => setFormBarang(it)} className="p-1 text-blue-600 hover:text-blue-800" title="Edit barang"><Edit2 className="w-3.5 h-3.5" /></button>
                        ) : (
                          <span className="inline-flex text-slate-300" title="Hanya user ADMIN"><Lock className="w-3.5 h-3.5" /></span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'jenis' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={addJenis} className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Tambah Jenis Barang</h3>
            <input placeholder="Kode Jenis" value={newJenis.kd_jenis_barang} onChange={(e) => setNewJenis({ ...newJenis, kd_jenis_barang: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input placeholder="Keterangan" value={newJenis.keterangan} onChange={(e) => setNewJenis({ ...newJenis, keterangan: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <button className="w-full py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan</button>
          </form>
          <div className="lg:col-span-2 bg-white rounded-2xl border overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2.5 px-3 text-left">Kode</th><th className="py-2.5 px-3 text-left">Keterangan</th><th className="py-2.5 px-3 text-center">Hapus</th></tr></thead>
              <tbody>
                {jenis.map((j) => (
                  <tr key={j.nomor} className="border-t">
                    <td className="py-2 px-3 font-mono">{j.kd_jenis_barang}</td>
                    <td className="py-2 px-3">{j.keterangan}</td>
                    <td className="py-2 px-3 text-center">
                      <button onClick={async () => { await fetch(`/api/jenis?id=${j.nomor}`, { method: 'DELETE' }); loadJenis(); }} className="text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pemasok' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={addSup} className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Tambah Pemasok</h3>
            <input placeholder="Kode Supplier" value={newSup.pemasok_id} onChange={(e) => setNewSup({ ...newSup, pemasok_id: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input placeholder="Nama Perusahaan" value={newSup.nama_perusahaan} onChange={(e) => setNewSup({ ...newSup, nama_perusahaan: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input placeholder="Nama Sales" value={newSup.nama_sales} onChange={(e) => setNewSup({ ...newSup, nama_sales: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <input placeholder="Alamat" value={newSup.alamat} onChange={(e) => setNewSup({ ...newSup, alamat: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <input placeholder="No. Telepon" value={newSup.telp1} onChange={(e) => setNewSup({ ...newSup, telp1: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <button className="w-full py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan</button>
          </form>
          <div className="lg:col-span-2 bg-white rounded-2xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2.5 px-3 text-left">Kode</th><th className="py-2.5 px-3 text-left">Perusahaan</th><th className="py-2.5 px-3 text-left">Sales</th><th className="py-2.5 px-3 text-left">Telp</th></tr></thead>
                <tbody>
                  {pemasok.map((s) => (
                    <tr key={s.nomor} className="border-t">
                      <td className="py-2 px-3 font-mono">{s.pemasok_id}</td>
                      <td className="py-2 px-3 font-medium">{s.nama_perusahaan}<div className="text-[10px] text-slate-400">{s.alamat}</div></td>
                      <td className="py-2 px-3">{s.nama_sales}</td>
                      <td className="py-2 px-3">{s.telp1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'pelanggan' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={addPel} className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Tambah Pelanggan</h3>
            <input placeholder="Kode Pelanggan" value={newPel.pelanggan_id} onChange={(e) => setNewPel({ ...newPel, pelanggan_id: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input placeholder="Nama Pelanggan" value={newPel.nama_pelanggan} onChange={(e) => setNewPel({ ...newPel, nama_pelanggan: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input placeholder="Alamat" value={newPel.alamat} onChange={(e) => setNewPel({ ...newPel, alamat: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <input placeholder="Telepon" value={newPel.telp1} onChange={(e) => setNewPel({ ...newPel, telp1: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <button className="w-full py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan</button>
          </form>
          <div className="lg:col-span-2 bg-white rounded-2xl border overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2.5 px-3 text-left">Kode</th><th className="py-2.5 px-3 text-left">Nama</th><th className="py-2.5 px-3 text-left">Alamat</th><th className="py-2.5 px-3 text-left">Telp</th></tr></thead>
              <tbody>
                {pelanggan.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-slate-400">Belum ada data pelanggan.</td></tr>
                ) : pelanggan.map((p) => (
                  <tr key={p.nomor} className="border-t">
                    <td className="py-2 px-3 font-mono">{p.pelanggan_id}</td>
                    <td className="py-2 px-3 font-medium">{p.nama_pelanggan}</td>
                    <td className="py-2 px-3">{p.alamat}</td>
                    <td className="py-2 px-3">{p.telp1}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formBarang && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveBarang} className="bg-white rounded-2xl w-full max-w-2xl p-6 space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-base">{formBarang.nomor ? 'Edit Barang' : 'Tambah Barang Baru'}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label>Kode Item<input value={formBarang.item_id || ''} disabled={Boolean(formBarang.nomor)} onChange={(e) => setFormBarang({ ...formBarang, item_id: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" required /></label>
              <label>Barcode<input value={formBarang.barcode || ''} onChange={(e) => setFormBarang({ ...formBarang, barcode: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Satuan<input value={formBarang.satuan || ''} onChange={(e) => setFormBarang({ ...formBarang, satuan: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label className="col-span-2">Nama Barang<input value={formBarang.nama_item || ''} onChange={(e) => setFormBarang({ ...formBarang, nama_item: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" required /></label>
              <label>Jenis<input value={formBarang.jenis || ''} onChange={(e) => setFormBarang({ ...formBarang, jenis: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Stok Etalase<input type="number" value={formBarang.jumlah ?? 0} onChange={(e) => setFormBarang({ ...formBarang, jumlah: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Stok Gudang<input type="number" value={formBarang.jumlah_di_gudang ?? 0} onChange={(e) => setFormBarang({ ...formBarang, jumlah_di_gudang: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Stok Minimum<input type="number" value={formBarang.minimum_jumlah ?? 0} onChange={(e) => setFormBarang({ ...formBarang, minimum_jumlah: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Harga Beli<input type="number" value={formBarang.harga_beli ?? 0} onChange={(e) => setFormBarang({ ...formBarang, harga_beli: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Harga Jual 1<input type="number" value={formBarang.harga_jual ?? 0} onChange={(e) => setFormBarang({ ...formBarang, harga_jual: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Harga Jual Min<input type="number" value={formBarang.harga_jual_minimal ?? 0} onChange={(e) => setFormBarang({ ...formBarang, harga_jual_minimal: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Qty Grosir (2)<input type="number" value={formBarang.jumlah2 ?? 0} onChange={(e) => setFormBarang({ ...formBarang, jumlah2: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Harga Grosir (2)<input type="number" value={formBarang.harga2 ?? 0} onChange={(e) => setFormBarang({ ...formBarang, harga2: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
              <label>Kode Supplier<input value={formBarang.produsen || ''} onChange={(e) => setFormBarang({ ...formBarang, produsen: e.target.value })} className="w-full mt-1 px-2.5 py-1.5 border rounded-lg" /></label>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setFormBarang(null)} className="px-4 py-2 text-xs rounded-xl border">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs rounded-xl bg-brand-600 text-white font-semibold">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
