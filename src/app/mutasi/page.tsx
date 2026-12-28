'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber } from '@/lib/format';
import { ArrowLeftRight, Play, Plus, Trash2, Printer, Search, RotateCcw } from 'lucide-react';

const ARAH_OPTIONS = [
  { id: '0', label: 'Gudang → Toko / Etalase', asal: 'Gudang', tujuan: 'Toko' },
  { id: '1', label: 'Toko / Etalase → Gudang', asal: 'Toko', tujuan: 'Gudang' },
  { id: '2', label: 'Etalase → Gudang BS (Rusak)', asal: 'Toko', tujuan: 'Gudang BS' },
  { id: '3', label: 'Gudang BS → Etalase', asal: 'Gudang BS', tujuan: 'Toko' },
];

const JENIS_BADGE: Record<string, string> = {
  '0': 'Gudang → Toko',
  G: 'Gudang → Toko',
  '1': 'Toko → Gudang',
  E: 'Toko → Gudang',
  '2': 'Etalase → BS',
  '3': 'BS → Etalase',
};

export default function MutasiPage() {
  const [jenis, setJenis] = useState('0');
  const [sesiAktif, setSesiAktif] = useState(false);
  const [kode, setKode] = useState('');
  const [found, setFound] = useState<any>(null);
  const [qty, setQty] = useState('1');
  const [queue, setQueue] = useState<Array<{ item_id: string; barcode: string; nama_item: string; satuan: string; jumlah: number; stokAsal: number }>>([]);
  const [diserahkan, setDiserahkan] = useState('');
  const [diterima, setDiterima] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [filterJenis, setFilterJenis] = useState('');
  const [filterQ, setFilterQ] = useState('');
  const [bukti, setBukti] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const arah = ARAH_OPTIONS.find((a) => a.id === jenis) || ARAH_OPTIONS[0];

  async function loadHistory() {
    const sp = new URLSearchParams();
    if (filterQ) sp.set('q', filterQ);
    if (filterJenis !== '') sp.set('jenis', filterJenis);
    const r = await fetch(`/api/stok/mutasi?${sp.toString()}`);
    const d = await r.json();
    setHistory(d.items || []);
  }

  useEffect(() => {
    loadHistory();
  }, [filterJenis]);

  function mulaiSesi() {
    setErr(''); setMsg('');
    setQueue([]);
    setFound(null);
    setKode('');
    setSesiAktif(true);
  }

  function batalSesi() {
    setSesiAktif(false);
    setQueue([]);
    setFound(null);
    setKode('');
    setDiserahkan('');
    setDiterima('');
  }

  function getStokAsal(it: any): number {
    if (jenis === '0') return Number(it.jumlah_di_gudang || 0);
    if (jenis === '1' || jenis === '2') return Number(it.jumlah || 0);
    return Number(it.bs || 0);
  }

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
    const asal = getStokAsal(it);
    setQty(jenis === '0' ? String(asal > 0 ? asal : 0) : '1');
  }

  function tambahKeAntrean(e: React.FormEvent) {
    e.preventDefault();
    if (!found) return;
    setErr('');
    const jumlah = Number(qty || 0);
    const stokAsal = getStokAsal(found);
    if (jumlah <= 0) { setErr('Jumlah mutasi harus lebih dari 0.'); return; }
    if (jumlah > stokAsal) {
      setErr(`Jumlah mutasi (${jumlah}) melebihi stok ${arah.asal} (${stokAsal}).`);
      return;
    }
    setQueue((prev) => {
      const idx = prev.findIndex((x) => x.item_id === found.item_id);
      if (idx >= 0) {
        const next = [...prev];
        const total = next[idx].jumlah + jumlah;
        if (total > stokAsal) {
          setErr(`Total antrean untuk barang ini (${total}) melebihi stok ${arah.asal} (${stokAsal}).`);
          return prev;
        }
        next[idx] = { ...next[idx], jumlah: total };
        return next;
      }
      return [...prev, {
        item_id: found.item_id,
        barcode: found.barcode || '',
        nama_item: found.nama_item,
        satuan: found.satuan || 'PCS',
        jumlah,
        stokAsal,
      }];
    });
    setFound(null);
    setKode('');
    setQty('1');
  }

  async function prosesMutasi() {
    if (queue.length === 0) { setErr('Antrean mutasi masih kosong.'); return; }
    if (!diserahkan.trim() || !diterima.trim()) {
      setErr('Nama yang menyerahkan dan yang menerima barang wajib diisi.');
      return;
    }
    setLoading(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/stok/mutasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jenis,
          diserahkan: diserahkan.trim(),
          diterima: diterima.trim(),
          items: queue.map((q) => ({ item_id: q.item_id, jumlah: q.jumlah })),
        }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Gagal memproses mutasi.'); return; }
      setBukti(d.bukti);
      setMsg(`Mutasi ${queue.length} item berhasil diproses.`);
      setSesiAktif(false);
      setQueue([]);
      setDiserahkan('');
      setDiterima('');
      loadHistory();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Mutasi Barang">
      <div className="no-print space-y-6">
        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

        {/* Panel Sesi Mutasi */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-brand-600" />
                Proses Mutasi Barang (Batch)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih arah mutasi, mulai sesi, scan barang ke antrean, isi nama serah-terima, lalu proses &amp; cetak bukti.
              </p>
            </div>
            {!sesiAktif ? (
              <button onClick={mulaiSesi} className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5" /> Mulai Sesi Mutasi
              </button>
            ) : (
              <button onClick={batalSesi} className="px-3.5 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-medium inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" /> Batalkan Sesi
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {ARAH_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`p-3 rounded-xl border text-xs cursor-pointer flex items-center gap-2 transition ${
                  jenis === opt.id ? 'border-brand-500 bg-emerald-50 text-emerald-900 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                } ${sesiAktif ? 'opacity-60 pointer-events-none' : ''}`}
              >
                <input
                  type="radio"
                  name="arah_mutasi"
                  checked={jenis === opt.id}
                  disabled={sesiAktif}
                  onChange={() => setJenis(opt.id)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>

          {sesiAktif && (
            <div className="pt-3 border-t space-y-4">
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
                <form onSubmit={tambahKeAntrean} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-end gap-4">
                  <div className="flex-1 min-w-[220px]">
                    <div className="text-[11px] text-slate-500 font-mono">{found.item_id} &bull; {found.barcode}</div>
                    <div className="font-semibold text-sm text-slate-900">{found.nama_item}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      Etalase: <b>{formatNumber(found.jumlah)}</b> &bull; Gudang: <b>{formatNumber(found.jumlah_di_gudang)}</b> &bull; BS: <b>{formatNumber(found.bs)}</b>
                    </div>
                  </div>
                  <label className="text-xs">
                    Jumlah Mutasi ({found.satuan || 'PCS'})
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className="block mt-1 w-32 px-3 py-2 border bg-white rounded-xl text-xs"
                    />
                  </label>
                  <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" /> Tambah ke Antrean
                  </button>
                </form>
              )}

              {/* Antrean mutasi */}
              <div className="border rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b text-xs font-semibold flex justify-between">
                  <span>Antrean Mutasi ({arah.label})</span>
                  <span>{queue.length} item</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/60 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 text-left">Kode</th>
                      <th className="py-2 px-3 text-left">Nama Barang</th>
                      <th className="py-2 px-3 text-right">Stok {arah.asal}</th>
                      <th className="py-2 px-3 text-right">Qty Mutasi</th>
                      <th className="py-2 px-3 text-center">Hapus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.length === 0 ? (
                      <tr><td colSpan={5} className="py-6 text-center text-slate-400">Belum ada barang di antrean mutasi.</td></tr>
                    ) : queue.map((it) => (
                      <tr key={it.item_id} className="border-t">
                        <td className="py-2 px-3 font-mono">{it.item_id}</td>
                        <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                        <td className="py-2 px-3 text-right">{formatNumber(it.stokAsal)}</td>
                        <td className="py-2 px-3 text-right font-semibold">{formatNumber(it.jumlah)} {it.satuan}</td>
                        <td className="py-2 px-3 text-center">
                          <button onClick={() => setQueue((p) => p.filter((x) => x.item_id !== it.item_id))} className="text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Nama serah terima + tombol proses */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <label className="text-xs">
                  Yang Menyerahkan ({arah.asal})
                  <input value={diserahkan} onChange={(e) => setDiserahkan(e.target.value)} placeholder="Nama petugas..." className="w-full mt-1 px-3 py-2 border rounded-xl text-xs" />
                </label>
                <label className="text-xs">
                  Yang Menerima ({arah.tujuan})
                  <input value={diterima} onChange={(e) => setDiterima(e.target.value)} placeholder="Nama penerima..." className="w-full mt-1 px-3 py-2 border rounded-xl text-xs" />
                </label>
                <button
                  onClick={prosesMutasi}
                  disabled={loading || queue.length === 0}
                  className="px-4 py-2.5 bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  {loading ? 'Memproses...' : 'Proses Mutasi & Cetak Bukti'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Riwayat Mutasi */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap gap-2 items-center justify-between">
            <h3 className="font-semibold text-sm">Riwayat Mutasi Barang</h3>
            <div className="flex flex-wrap gap-2 items-center">
              <select value={filterJenis} onChange={(e) => setFilterJenis(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs">
                <option value="">Semua Arah</option>
                {ARAH_OPTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
              <input value={filterQ} onChange={(e) => setFilterQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadHistory()} placeholder="Cari barang / petugas..." className="px-3 py-1.5 border rounded-lg text-xs" />
              <button onClick={loadHistory} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs">Filter</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 text-left">Tanggal / Jam</th>
                  <th className="py-2.5 px-3 text-left">Kode</th>
                  <th className="py-2.5 px-3 text-left">Nama Barang</th>
                  <th className="py-2.5 px-2 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-left">Arah</th>
                  <th className="py-2.5 px-3 text-left">Menyerahkan</th>
                  <th className="py-2.5 px-3 text-left">Menerima</th>
                </tr>
              </thead>
              <tbody>
                {history.map((m) => (
                  <tr key={m.nomor} className="border-t border-slate-100">
                    <td className="py-2 px-3 whitespace-nowrap">{m.tanggal ? new Date(m.tanggal).toLocaleDateString('id-ID') : '-'} <span className="text-slate-400">{m.jam}</span></td>
                    <td className="py-2 px-3 font-mono">{m.item_id}</td>
                    <td className="py-2 px-3 font-medium">{m.nama_item}</td>
                    <td className="py-2 px-2 text-right font-semibold tabular-nums">{formatNumber(m.jumlah)}</td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px]">{JENIS_BADGE[String(m.jenis)] || m.jenis}</span></td>
                    <td className="py-2 px-3">{m.diserahkan}</td>
                    <td className="py-2 px-3">{m.diterima}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal / Cetak Bukti Mutasi (sesuai MutasiFormU) */}
      {bukti && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 space-y-4 print:rounded-none print:max-w-none print:p-4">
            <div className="text-center border-b pb-3">
              <div className="text-xs font-semibold text-slate-500">SANMART SWALAYAN</div>
              <h3 className="font-bold text-base mt-0.5">{bukti.judul}</h3>
              <div className="text-xs text-slate-500 mt-0.5">Bandung, {bukti.tanggal} {bukti.jam}</div>
            </div>
            <table className="w-full text-xs border">
              <thead className="bg-slate-50">
                <tr>
                  <th className="py-2 px-3 border text-left">Kode</th>
                  <th className="py-2 px-3 border text-left">Nama Barang</th>
                  <th className="py-2 px-3 border text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {bukti.items.map((it: any) => (
                  <tr key={it.item_id}>
                    <td className="py-1.5 px-3 border font-mono">{it.item_id}</td>
                    <td className="py-1.5 px-3 border">{it.nama_item}</td>
                    <td className="py-1.5 px-3 border text-right font-semibold">{formatNumber(it.jumlah)} {it.satuan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
              <div>
                <div>Yang Menyerahkan,</div>
                <div className="h-14" />
                <div className="font-semibold border-t border-slate-400 pt-1 inline-block min-w-[140px]">{bukti.diserahkan}</div>
              </div>
              <div>
                <div>Yang Menerima,</div>
                <div className="h-14" />
                <div className="font-semibold border-t border-slate-400 pt-1 inline-block min-w-[140px]">{bukti.diterima}</div>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 pt-4 border-t">
              <button onClick={() => setBukti(null)} className="px-4 py-2 text-xs rounded-xl border">Tutup</button>
              <button onClick={() => window.print()} className="px-4 py-2 text-xs rounded-xl bg-brand-600 text-white font-semibold inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Cetak Bukti
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
