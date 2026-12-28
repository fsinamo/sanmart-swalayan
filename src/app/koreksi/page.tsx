'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah } from '@/lib/format';
import { SlidersHorizontal, Plus, Trash2, Printer, ShieldCheck, Search } from 'lucide-react';

export default function KoreksiPage() {
  const [user, setUser] = useState<{ username: string; role: string } | null>(null);
  const [kode, setKode] = useState('');
  const [found, setFound] = useState<any>(null);
  const [etaBaru, setEtaBaru] = useState('0');
  const [gudBaru, setGudBaru] = useState('0');
  const [queue, setQueue] = useState<Array<{
    item_id: string;
    barcode: string;
    nama_item: string;
    harga_beli: number;
    etaLama: number;
    gudLama: number;
    koreksi: number;
    koreksi_gudang: number;
  }>>([]);
  const [koreksiOleh, setKoreksiOleh] = useState('');
  const [disetujui, setDisetujui] = useState('');
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [filterQ, setFilterQ] = useState('');
  const [beritaAcara, setBeritaAcara] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = (user?.role || '').toUpperCase() === 'ADMIN';

  async function loadHistory() {
    const r = await fetch(`/api/stok/koreksi?q=${encodeURIComponent(filterQ)}`);
    const d = await r.json();
    setHistory(d.items || []);
  }

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.user) {
          setUser(d.user);
          setKoreksiOleh(d.user.username);
          if (d.user.role.toUpperCase() === 'ADMIN') setDisetujui(d.user.username);
        }
      })
      .catch(() => {});
    loadHistory();
  }, []);

  async function cariBarang() {
    if (!kode.trim()) return;
    setErr('');
    const r = await fetch(`/api/barang?exact=${encodeURIComponent(kode.trim())}`);
    const d = await r.json();
    if (!d.items?.[0]) {
      setErr('Kode barang / barcode tidak ditemukan.');
      setFound(null);
      return;
    }
    const it = d.items[0];
    setFound(it);
    setEtaBaru(String(it.jumlah));
    setGudBaru(String(it.jumlah_di_gudang));
  }

  function tambahAntrean(e: React.FormEvent) {
    e.preventDefault();
    if (!found) return;
    const item = {
      item_id: found.item_id,
      barcode: found.barcode || '',
      nama_item: found.nama_item,
      harga_beli: Number(found.harga_beli || 0),
      etaLama: Number(found.jumlah || 0),
      gudLama: Number(found.jumlah_di_gudang || 0),
      koreksi: Number(etaBaru ?? 0),
      koreksi_gudang: Number(gudBaru ?? 0),
    };
    setQueue((prev) => [...prev.filter((x) => x.item_id !== item.item_id), item]);
    setFound(null);
    setKode('');
  }

  async function prosesKoreksi() {
    if (queue.length === 0) { setErr('Antrean koreksi masih kosong.'); return; }
    if (!isAdmin && (!adminUser.trim() || !adminPass.trim())) {
      setErr('Wajib mengisi username & password otorisasi ADMIN sebelum memproses koreksi.');
      return;
    }
    setLoading(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/stok/koreksi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: queue.map((q) => ({ item_id: q.item_id, koreksi: q.koreksi, koreksi_gudang: q.koreksi_gudang })),
          koreksi_oleh: koreksiOleh.trim() || user?.username || '',
          disetujui: disetujui.trim() || adminUser.trim() || user?.username || '',
          admin_username: adminUser.trim() || undefined,
          admin_password: adminPass || undefined,
        }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Gagal memproses koreksi stok.'); return; }
      setBeritaAcara(d.beritaAcara);
      setMsg(`Koreksi stok untuk ${queue.length} item berhasil disimpan.`);
      setQueue([]);
      setAdminPass('');
      loadHistory();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Koreksi Stok">
      <div className="no-print space-y-6">
        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-600" />
              Koreksi Stok Langsung (Batch + Otorisasi ADMIN)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masukkan barang yang stok etalase/gudangnya akan dikoreksi ke antrean. Proses penyimpanan wajib disetujui user <b>ADMIN</b>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && cariBarang()}
              placeholder="Scan Barcode atau Ketik Kode Barang lalu Enter..."
              className="flex-1 min-w-[240px] max-w-md px-3 py-2 border border-slate-300 rounded-xl text-xs"
              autoFocus
            />
            <button type="button" onClick={cariBarang} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Cari Barang
            </button>
          </div>

          {found && (
            <form onSubmit={tambahAntrean} className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[220px]">
                <div className="text-[11px] text-amber-700 font-mono">{found.item_id} &bull; {found.barcode}</div>
                <div className="font-semibold text-sm text-slate-900">{found.nama_item}</div>
                <div className="text-xs text-slate-700 mt-1">
                  Etalase Lama: <b>{formatNumber(found.jumlah)}</b> &bull; Gudang Lama: <b>{formatNumber(found.jumlah_di_gudang)}</b> &bull; H. Beli: <b>{formatRupiah(found.harga_beli)}</b>
                </div>
              </div>
              <label className="text-xs">
                Etalase Baru
                <input type="number" step="any" value={etaBaru} onChange={(e) => setEtaBaru(e.target.value)} className="block mt-1 w-28 px-3 py-2 border bg-white rounded-xl text-xs" />
              </label>
              <label className="text-xs">
                Gudang Baru
                <input type="number" step="any" value={gudBaru} onChange={(e) => setGudBaru(e.target.value)} className="block mt-1 w-28 px-3 py-2 border bg-white rounded-xl text-xs" />
              </label>
              <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Tambah ke Antrean
              </button>
            </form>
          )}

          {/* Antrean Koreksi */}
          <div className="border rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b text-xs font-semibold flex justify-between">
              <span>Daftar Antrean Koreksi</span>
              <span>{queue.length} item</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50/60 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">Kode</th>
                    <th className="py-2 px-3 text-left">Nama Barang</th>
                    <th className="py-2 px-2 text-right">H. Beli</th>
                    <th className="py-2 px-2 text-right">Eta Lama → Baru</th>
                    <th className="py-2 px-2 text-right">Gud Lama → Baru</th>
                    <th className="py-2 px-3 text-center">Hapus</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.length === 0 ? (
                    <tr><td colSpan={6} className="py-6 text-center text-slate-400">Belum ada barang di antrean koreksi.</td></tr>
                  ) : queue.map((it) => (
                    <tr key={it.item_id} className="border-t">
                      <td className="py-2 px-3 font-mono">{it.item_id}</td>
                      <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatRupiah(it.harga_beli)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.etaLama)} → <b>{formatNumber(it.koreksi)}</b></td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.gudLama)} → <b>{formatNumber(it.koreksi_gudang)}</b></td>
                      <td className="py-2 px-3 text-center">
                        <button onClick={() => setQueue((p) => p.filter((x) => x.item_id !== it.item_id))} className="text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Otorisasi & Proses */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              {isAdmin ? 'Anda login sebagai ADMIN (otorisasi otomatis aktif)' : 'Otorisasi Wajib User ADMIN'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label>
                Koreksi Oleh
                <input value={koreksiOleh} onChange={(e) => setKoreksiOleh(e.target.value)} className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" />
              </label>
              <label>
                Disetujui Oleh
                <input value={disetujui} onChange={(e) => setDisetujui(e.target.value)} className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" />
              </label>
              {!isAdmin && (
                <>
                  <label>
                    Username ADMIN
                    <input value={adminUser} onChange={(e) => setAdminUser(e.target.value)} placeholder="admin..." className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" />
                  </label>
                  <label>
                    Password ADMIN
                    <input type="password" value={adminPass} onChange={(e) => setAdminPass(e.target.value)} placeholder="••••••" className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" />
                  </label>
                </>
              )}
            </div>
            <div className="flex justify-end">
              <button
                onClick={prosesKoreksi}
                disabled={loading || queue.length === 0}
                className="px-5 py-2.5 bg-amber-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {loading ? 'Menyimpan...' : 'Proses Koreksi & Cetak Berita Acara'}
              </button>
            </div>
          </div>
        </div>

        {/* Riwayat Koreksi */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap gap-2 items-center justify-between">
            <h3 className="font-semibold text-sm">Riwayat Koreksi Stok</h3>
            <div className="flex gap-2">
              <input value={filterQ} onChange={(e) => setFilterQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadHistory()} placeholder="Cari barang / petugas..." className="px-3 py-1.5 border rounded-lg text-xs" />
              <button onClick={loadHistory} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs">Cari</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 text-left">Tanggal</th>
                  <th className="py-2.5 px-3 text-left">Kode</th>
                  <th className="py-2.5 px-3 text-left">Nama Barang</th>
                  <th className="py-2.5 px-2 text-right">Eta Lama → Baru</th>
                  <th className="py-2.5 px-2 text-right">Gud Lama → Baru</th>
                  <th className="py-2.5 px-3 text-left">Koreksi Oleh</th>
                  <th className="py-2.5 px-3 text-left">Disetujui</th>
                </tr>
              </thead>
              <tbody>
                {history.map((k) => (
                  <tr key={k.nomor} className="border-t border-slate-100">
                    <td className="py-2 px-3 whitespace-nowrap">{k.tanggal ? new Date(k.tanggal).toLocaleDateString('id-ID') : '-'}</td>
                    <td className="py-2 px-3 font-mono">{k.item_id}</td>
                    <td className="py-2 px-3 font-medium">{k.nama_item}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatNumber(k.jumlah)} → <b>{formatNumber(k.koreksi)}</b></td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatNumber(k.jumlah_gudang)} → <b>{formatNumber(k.koreksi_gudang)}</b></td>
                    <td className="py-2 px-3">{k.koreksi_oleh}</td>
                    <td className="py-2 px-3">{k.disetujui}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal / Cetak Berita Acara Koreksi (sesuai KoreksiPrintU) */}
      {beritaAcara && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl w-full max-w-3xl p-6 space-y-4 print:rounded-none print:max-w-none print:p-4">
            <div className="text-center border-b pb-3">
              <div className="text-xs font-semibold text-slate-500">SANMART SWALAYAN</div>
              <h3 className="font-bold text-base mt-0.5">BERITA ACARA KOREKSI STOK</h3>
              <div className="text-xs text-slate-500 mt-0.5">Bandung, {beritaAcara.tanggal} {beritaAcara.jam}</div>
            </div>
            <table className="w-full text-xs border">
              <thead className="bg-slate-50">
                <tr>
                  <th className="py-2 px-2 border text-left">Kode</th>
                  <th className="py-2 px-2 border text-left">Nama Barang</th>
                  <th className="py-2 px-2 border text-right">H. Beli</th>
                  <th className="py-2 px-2 border text-right">Eta Lama</th>
                  <th className="py-2 px-2 border text-right">Eta Baru</th>
                  <th className="py-2 px-2 border text-right">Gud Lama</th>
                  <th className="py-2 px-2 border text-right">Gud Baru</th>
                </tr>
              </thead>
              <tbody>
                {beritaAcara.items.map((it: any) => (
                  <tr key={it.item_id}>
                    <td className="py-1.5 px-2 border font-mono">{it.item_id}</td>
                    <td className="py-1.5 px-2 border">{it.nama_item}</td>
                    <td className="py-1.5 px-2 border text-right">{formatRupiah(it.harga_beli)}</td>
                    <td className="py-1.5 px-2 border text-right">{formatNumber(it.jumlah_lama)}</td>
                    <td className="py-1.5 px-2 border text-right font-semibold">{formatNumber(it.koreksi)}</td>
                    <td className="py-1.5 px-2 border text-right">{formatNumber(it.gudang_lama)}</td>
                    <td className="py-1.5 px-2 border text-right font-semibold">{formatNumber(it.koreksi_gudang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
              <div>
                <div>Koreksi Oleh,</div>
                <div className="h-14" />
                <div className="font-semibold border-t border-slate-400 pt-1 inline-block min-w-[140px]">{beritaAcara.koreksi_oleh}</div>
              </div>
              <div>
                <div>Disetujui Oleh,</div>
                <div className="h-14" />
                <div className="font-semibold border-t border-slate-400 pt-1 inline-block min-w-[140px]">{beritaAcara.disetujui}</div>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 pt-4 border-t">
              <button onClick={() => setBeritaAcara(null)} className="px-4 py-2 text-xs rounded-xl border">Tutup</button>
              <button onClick={() => window.print()} className="px-4 py-2 text-xs rounded-xl bg-amber-600 text-white font-semibold inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Cetak Berita Acara
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
