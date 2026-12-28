'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber } from '@/lib/format';
import { ClipboardCheck, Play, Search, Printer, CheckCircle2, Lock } from 'lucide-react';

export default function StockOpnamePage() {
  const [tab, setTab] = useState<'aktif' | 'riwayat'>('aktif');
  const [userRole, setUserRole] = useState('');
  const [summary, setSummary] = useState({ total_sku: 0, sudah_hitung: 0, ada_selisih: 0 });
  const [items, setItems] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [diffOnly, setDiffOnly] = useState(false);
  const [countedOnly, setCountedOnly] = useState(false);
  const [scanKode, setScanKode] = useState('');
  const [scanItem, setScanItem] = useState<any>(null);
  const [scanQty, setScanQty] = useState('0');
  const [laporan, setLaporan] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = userRole.toUpperCase() === 'ADMIN';

  async function loadAktif() {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (diffOnly) sp.set('diff', '1');
    if (countedOnly) sp.set('counted', '1');
    const r = await fetch(`/api/stock-opname?${sp.toString()}`);
    const d = await r.json();
    setSummary(d.summary || { total_sku: 0, sudah_hitung: 0, ada_selisih: 0 });
    setItems(d.items || []);
  }

  async function loadHistory() {
    const r = await fetch('/api/stock-opname?history=1');
    const d = await r.json();
    setHistory(d.history || []);
  }

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => { if (d?.user?.role) setUserRole(d.user.role); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === 'aktif') loadAktif();
    else loadHistory();
  }, [tab, diffOnly, countedOnly]);

  async function mulaiOpname() {
    if (!confirm('Mulai sesi Stock Opname baru? Snapshot stok etalase saat ini akan menggantikan sesi opname sementara sebelumnya.')) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/stock-opname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start' }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Gagal memulai sesi opname.'); return; }
      setMsg(`Sesi Stock Opname dimulai dengan snapshot ${formatNumber(d.total_sku)} barang.`);
      loadAktif();
    } finally {
      setLoading(false);
    }
  }

  async function cariScan() {
    if (!scanKode.trim()) return;
    setErr('');
    const r = await fetch(`/api/stock-opname?q=${encodeURIComponent(scanKode.trim())}`);
    const d = await r.json();
    const match = (d.items || []).find(
      (x: any) => x.barcode === scanKode.trim() || x.item_id.toUpperCase() === scanKode.trim().toUpperCase()
    ) || d.items?.[0];
    if (!match) {
      setErr('Kode barang tidak ditemukan dalam sesi Stock Opname aktif.');
      setScanItem(null);
      return;
    }
    setScanItem(match);
    setScanQty(match.sudah_hitung ? String(match.jumlah) : String(match.jumlah_asal));
  }

  async function simpanHitung(e: React.FormEvent) {
    e.preventDefault();
    if (!scanItem) return;
    setErr(''); setMsg('');
    const r = await fetch('/api/stock-opname', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'count', code: scanItem.item_id, jumlah: Number(scanQty || 0) }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error || 'Gagal menyimpan hitungan fisik.'); return; }
    setMsg(`Tersimpan: ${scanItem.nama_item} → fisik ${formatNumber(Number(scanQty || 0))}.`);
    setScanItem(null);
    setScanKode('');
    loadAktif();
  }

  async function finalizeLaporan() {
    setLoading(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/stock-opname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'finalize' }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Gagal menyimpan laporan opname.'); return; }
      setLaporan(d.laporan);
      setMsg('Selisih dihitung & disimpan ke Riwayat Stock Opname.');
    } finally {
      setLoading(false);
    }
  }

  async function applyKeMaster() {
    if (!isAdmin) { setErr('Hanya user ADMIN yang dapat memperbarui stok master barang.'); return; }
    if (!confirm('PERINGATAN: Proses ini akan memperbarui stok etalase seluruh barang yang sudah dihitung sesuai hasil Stock Opname. Lanjutkan?')) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/stock-opname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'apply_stock' }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || 'Gagal memperbarui stok master barang.'); return; }
      setMsg(`Stok etalase untuk ${formatNumber(d.updated_count)} barang berhasil diperbarui sesuai hasil Stock Opname!`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Stok Opname">
      <div className="no-print space-y-5">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('aktif')} className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === 'aktif' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Sesi Aktif
          </button>
          <button onClick={() => setTab('riwayat')} className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === 'riwayat' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            Riwayat Opname
          </button>
        </div>

        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

        {tab === 'aktif' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Total SKU Snapshot</div>
                <div className="text-2xl font-bold mt-1">{formatNumber(summary.total_sku)}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Sudah Dihitung</div>
                <div className="text-2xl font-bold text-brand-600 mt-1">{formatNumber(summary.sudah_hitung)}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Ada Selisih</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">{formatNumber(summary.ada_selisih)}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold text-sm flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-brand-600" />
                  Input Hitung Fisik Stock Opname
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button onClick={mulaiOpname} disabled={loading} className="px-3.5 py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5" /> Mulai Sesi Baru
                  </button>
                  <button onClick={finalizeLaporan} disabled={loading || summary.sudah_hitung === 0} className="px-3.5 py-2 bg-brand-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5" /> Simpan Riwayat &amp; Cetak
                  </button>
                  {isAdmin ? (
                    <button onClick={applyKeMaster} disabled={loading || summary.sudah_hitung === 0} className="px-3.5 py-2 bg-amber-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Update Stok Master
                    </button>
                  ) : (
                    <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" /> Update Master: Khusus ADMIN
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <input
                  value={scanKode}
                  onChange={(e) => setScanKode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && cariScan()}
                  placeholder="Scan Barcode atau Ketik Kode Barang lalu Enter..."
                  className="flex-1 min-w-[240px] max-w-md px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <button onClick={cariScan} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium inline-flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" /> Cari
                </button>
              </div>

              {scanItem && (
                <form onSubmit={simpanHitung} className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-end gap-4">
                  <div className="flex-1 min-w-[220px]">
                    <div className="text-[11px] font-mono text-emerald-700">{scanItem.item_id} &bull; {scanItem.barcode}</div>
                    <div className="font-semibold text-sm text-slate-900">{scanItem.nama_item}</div>
                    <div className="text-xs text-slate-600 mt-0.5">Stok Sistem (Etalase): <b>{formatNumber(scanItem.jumlah_asal)}</b></div>
                  </div>
                  <label className="text-xs">
                    Jumlah Fisik
                    <input type="number" step="any" value={scanQty} onChange={(e) => setScanQty(e.target.value)} className="block mt-1 w-28 px-3 py-2 border bg-white rounded-xl text-xs" autoFocus />
                  </label>
                  <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan Hitungan</button>
                </form>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b flex flex-wrap gap-2 items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadAktif()} placeholder="Filter barang..." className="px-3 py-1.5 border rounded-lg text-xs" />
                  <button onClick={loadAktif} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs">Cari</button>
                  <label className="text-xs inline-flex items-center gap-1 ml-2"><input type="checkbox" checked={countedOnly} onChange={(e) => setCountedOnly(e.target.checked)} /> Sudah Dihitung</label>
                  <label className="text-xs inline-flex items-center gap-1 ml-2"><input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} /> Selisih Saja</label>
                </div>
                <div className="text-xs text-slate-500">Menampilkan {items.length} baris</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Kode / Barcode</th>
                      <th className="py-2.5 px-3 text-left">Nama Barang</th>
                      <th className="py-2.5 px-3 text-right">Stok Sistem</th>
                      <th className="py-2.5 px-3 text-right">Stok Fisik</th>
                      <th className="py-2.5 px-3 text-right">Selisih (Sys - Fis)</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-slate-400">Belum ada sesi Stock Opname aktif. Klik &ldquo;Mulai Sesi Baru&rdquo;.</td></tr>
                    ) : items.map((it) => {
                      const selisih = Number(it.jumlah_asal) - Number(it.jumlah);
                      return (
                        <tr key={it.id} className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono">{it.item_id}<div className="text-[10px] text-slate-400">{it.barcode}</div></td>
                          <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{formatNumber(it.jumlah_asal)}</td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold">{it.sudah_hitung ? formatNumber(it.jumlah) : '-'}</td>
                          <td className={`py-2 px-3 text-right tabular-nums font-semibold ${it.sudah_hitung && selisih !== 0 ? 'text-red-600' : 'text-slate-500'}`}>
                            {it.sudah_hitung ? formatNumber(selisih) : '-'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {it.sudah_hitung
                              ? <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-medium">Dihitung</span>
                              : <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px]">Belum</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === 'riwayat' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Tanggal</th>
                    <th className="py-2.5 px-3 text-left">Kode</th>
                    <th className="py-2.5 px-3 text-left">Nama Barang</th>
                    <th className="py-2.5 px-3 text-right">Stok Sistem</th>
                    <th className="py-2.5 px-3 text-right">Stok Fisik</th>
                    <th className="py-2.5 px-3 text-right">Selisih</th>
                    <th className="py-2.5 px-3 text-left">Petugas</th>
                  </tr>
                </thead>
                <tbody>
                  {history.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">Belum ada riwayat Stock Opname.</td></tr>
                  ) : history.map((h) => (
                    <tr key={h.nomor} className="border-t border-slate-100">
                      <td className="py-2 px-3 whitespace-nowrap">{h.tanggal ? new Date(h.tanggal).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="py-2 px-3 font-mono">{h.item_id}</td>
                      <td className="py-2 px-3 font-medium">{h.nama_item}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{formatNumber(h.jumlah_asal)}</td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">{formatNumber(h.jumlah)}</td>
                      <td className={`py-2 px-3 text-right tabular-nums font-semibold ${Number(h.variance) !== 0 ? 'text-red-600' : ''}`}>{formatNumber(h.variance)}</td>
                      <td className="py-2 px-3">{h.petugas || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal / Cetak Laporan Stock Opname (sesuai DaftarStockOpnamePrintU) */}
      {laporan && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl w-full max-w-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto print:rounded-none print:max-w-none print:max-h-none print:p-4">
            <div className="text-center border-b pb-3">
              <div className="text-xs font-semibold text-slate-500">SANMART SWALAYAN</div>
              <h3 className="font-bold text-base mt-0.5">LAPORAN HASIL STOCK OPNAME</h3>
              <div className="text-xs text-slate-500 mt-0.5">Tanggal: {laporan.tanggal} &bull; Petugas: {laporan.petugas}</div>
            </div>
            <table className="w-full text-xs border">
              <thead className="bg-slate-50">
                <tr>
                  <th className="py-2 px-2 border text-left">Kode</th>
                  <th className="py-2 px-2 border text-left">Nama Barang</th>
                  <th className="py-2 px-2 border text-right">Sistem</th>
                  <th className="py-2 px-2 border text-right">Fisik</th>
                  <th className="py-2 px-2 border text-right">Selisih</th>
                </tr>
              </thead>
              <tbody>
                {laporan.items.map((it: any) => (
                  <tr key={it.item_id}>
                    <td className="py-1.5 px-2 border font-mono">{it.item_id}</td>
                    <td className="py-1.5 px-2 border">{it.nama_item}</td>
                    <td className="py-1.5 px-2 border text-right">{formatNumber(it.jumlah_asal)}</td>
                    <td className="py-1.5 px-2 border text-right font-semibold">{formatNumber(it.jumlah)}</td>
                    <td className="py-1.5 px-2 border text-right font-semibold">{formatNumber(Number(it.jumlah_asal) - Number(it.jumlah))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="no-print flex justify-end gap-2 pt-4 border-t">
              <button onClick={() => setLaporan(null)} className="px-4 py-2 text-xs rounded-xl border">Tutup</button>
              <button onClick={() => window.print()} className="px-4 py-2 text-xs rounded-xl bg-brand-600 text-white font-semibold inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Cetak Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
