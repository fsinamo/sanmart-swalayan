'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah, todayISO } from '@/lib/format';

type Tab = 'po' | 'terima' | 'retur';

export default function PembelianPage() {
  const [tab, setTab] = useState<Tab>('po');
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [poList, setPoList] = useState<any[]>([]);
  const [pembelianList, setPembelianList] = useState<any[]>([]);
  const [returList, setReturList] = useState<any[]>([]);
  const [selectedSup, setSelectedSup] = useState('');
  const [poDraft, setPoDraft] = useState<any[]>([]);
  const [selectedPoId, setSelectedPoId] = useState('');
  const [terimaItems, setTerimaItems] = useState<any[]>([]);
  const [noFaktur, setNoFaktur] = useState('');
  const [jatuhTempo, setJatuhTempo] = useState(todayISO());
  const [target, setTarget] = useState<'ETALASE' | 'GUDANG'>('ETALASE');
  const [bsItems, setBsItems] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadAll() {
    const [sRes, pRes, bRes, rRes] = await Promise.all([
      fetch('/api/pemasok'),
      fetch('/api/po'),
      fetch('/api/pembelian'),
      fetch('/api/retur-pembelian'),
    ]);
    setSuppliers((await sRes.json()).items || []);
    setPoList((await pRes.json()).items || []);
    setPembelianList((await bRes.json()).items || []);
    setReturList((await rRes.json()).items || []);
  }

  useEffect(() => { loadAll(); }, []);

  async function suggestPo() {
    if (!selectedSup) return;
    setErr(''); setMsg('');
    const r = await fetch(`/api/po?action=suggest&pemasok_id=${encodeURIComponent(selectedSup)}`);
    const d = await r.json();
    setPoDraft(d.items || []);
    if ((d.items || []).length === 0) setMsg('Tidak ada barang di bawah stok minimum untuk supplier ini.');
  }

  async function savePo() {
    setErr(''); setMsg('');
    const r = await fetch('/api/po', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pemasok_id: selectedSup, items: poDraft }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg(`Pesanan Barang ${d.po_id} tersimpan (${formatRupiah(d.total_harga)}).`);
    setPoDraft([]);
    loadAll();
  }

  async function loadPoForTerima(poId: string) {
    setSelectedPoId(poId);
    if (!poId) { setTerimaItems([]); return; }
    const r = await fetch(`/api/po?po_id=${encodeURIComponent(poId)}`);
    setTerimaItems((await r.json()).items || []);
  }

  async function saveTerima() {
    if (!noFaktur || terimaItems.length === 0) { setErr('No. Faktur dan item wajib diisi.'); return; }
    setErr(''); setMsg('');
    const po = poList.find((p) => p.pembelian_id === selectedPoId);
    const r = await fetch('/api/pembelian', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        po_id: selectedPoId || null,
        nomor_faktur: noFaktur,
        pemasok_id: po?.pemasok_id || selectedSup,
        tgl_jatuh_tempo: jatuhTempo,
        target,
        items: terimaItems,
      }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg(`Pembelian ${d.pembelian_id} tersimpan ke ${target}!`);
    setNoFaktur('');
    setSelectedPoId('');
    setTerimaItems([]);
    loadAll();
  }

  async function loadBsForSup(supId: string) {
    setSelectedSup(supId);
    const r = await fetch(`/api/barang?produsen=${encodeURIComponent(supId)}&has_bs=1&limit=100`);
    const items = (await r.json()).items || [];
    setBsItems(items.map((it: any) => ({ ...it, qty: it.bs })));
  }

  async function saveRetur() {
    setErr(''); setMsg('');
    const r = await fetch('/api/retur-pembelian', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ produsen: selectedSup, items: bsItems.filter((x) => Number(x.qty) > 0) }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg(`Retur pembelian ${d.nomor_faktur} tersimpan.`);
    setBsItems([]);
    loadAll();
  }

  return (
    <AppShell title="Pengadaan, PO & Retur Pembelian">
      <div className="flex flex-wrap gap-2 mb-5">
        {([
          ['po', 'Pesanan Barang (PO)'],
          ['terima', 'Penerimaan / Pembelian'],
          ['retur', 'Retur Barang BS'],
        ] as Array<[Tab, string]>).map(([id, label]) => (
          <button
            key={id}
            onClick={() => { setTab(id); setMsg(''); setErr(''); }}
            className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === id ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

      {tab === 'po' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-xs font-medium text-slate-600 mb-1">Pilih Supplier</label>
                <select value={selectedSup} onChange={(e) => setSelectedSup(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs">
                  <option value="">-- Pilih Supplier --</option>
                  {suppliers.map((s) => <option key={s.nomor} value={s.pemasok_id}>{s.nama_perusahaan} ({s.pemasok_id})</option>)}
                </select>
              </div>
              <button onClick={suggestPo} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium">Generate Item &lt; Stok Min</button>
              {poDraft.length > 0 && (
                <button onClick={savePo} className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan PO ({poDraft.length} item)</button>
              )}
            </div>
            {poDraft.length > 0 && (
              <div className="overflow-x-auto border rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2 px-3 text-left">Barang</th><th className="py-2 px-2 text-right">Etalase</th><th className="py-2 px-2 text-right">Gudang</th><th className="py-2 px-2 text-right">Min</th><th className="py-2 px-2 text-center">Qty PO</th><th className="py-2 px-3 text-right">H. Beli</th></tr></thead>
                  <tbody>
                    {poDraft.map((it, i) => (
                      <tr key={it.item_id} className="border-t">
                        <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                        <td className="py-2 px-2 text-right">{formatNumber(it.ex_eta)}</td>
                        <td className="py-2 px-2 text-right">{formatNumber(it.ex_gud)}</td>
                        <td className="py-2 px-2 text-right">{formatNumber(it.minimum_jumlah)}</td>
                        <td className="py-2 px-2 text-center"><input type="number" value={it.qty_order} onChange={(e) => setPoDraft((p) => p.map((r, j) => (j === i ? { ...r, qty_order: Number(e.target.value) } : r)))} className="w-16 text-center border rounded py-1" /></td>
                        <td className="py-2 px-3 text-right">{formatRupiah(it.harga_beli)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border overflow-hidden">
            <div className="px-4 py-3 font-semibold text-sm border-b">Riwayat PO Terbaru</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2 px-3 text-left">No. PO</th><th className="py-2 px-3 text-left">Tanggal</th><th className="py-2 px-3 text-left">Supplier</th><th className="py-2 px-3 text-right">Total</th><th className="py-2 px-3 text-center">Status</th></tr></thead>
              <tbody>
                {poList.slice(0, 30).map((p) => (
                  <tr key={p.nomor} className="border-t">
                    <td className="py-2 px-3 font-mono">{p.pembelian_id}</td>
                    <td className="py-2 px-3">{String(p.tgl_pembelian || '').slice(0, 10)}</td>
                    <td className="py-2 px-3">{p.nama_perusahaan || p.pemasok_id}</td>
                    <td className="py-2 px-3 text-right">{formatRupiah(p.total_harga)}</td>
                    <td className="py-2 px-3 text-center">{p.flag === 'Y' ? <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Diterima</span> : <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'terima' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label>Pilih PO Pending
                <select value={selectedPoId} onChange={(e) => loadPoForTerima(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-xl">
                  <option value="">-- Pilih PO --</option>
                  {poList.filter((p) => p.flag !== 'Y').map((p) => <option key={p.nomor} value={p.pembelian_id}>{p.pembelian_id} - {p.nama_perusahaan}</option>)}
                </select>
              </label>
              <label>No. Faktur Supplier
                <input value={noFaktur} onChange={(e) => setNoFaktur(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-xl" placeholder="INV-..." />
              </label>
              <label>Jatuh Tempo
                <input type="date" value={jatuhTempo} onChange={(e) => setJatuhTempo(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-xl" />
              </label>
              <label>Tujuan Stok
                <select value={target} onChange={(e) => setTarget(e.target.value as 'ETALASE' | 'GUDANG')} className="w-full mt-1 px-3 py-2 border rounded-xl">
                  <option value="ETALASE">Etalase</option>
                  <option value="GUDANG">Gudang</option>
                </select>
              </label>
            </div>
            {terimaItems.length > 0 && (
              <>
                <div className="overflow-x-auto border rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2 px-3 text-left">Barang</th><th className="py-2 px-2 text-center">Qty Terima</th><th className="py-2 px-2 text-right">H. Beli</th><th className="py-2 px-3 text-right">H. Jual</th></tr></thead>
                    <tbody>
                      {terimaItems.map((it, i) => (
                        <tr key={it.nomor} className="border-t">
                          <td className="py-2 px-3 font-medium">{it.nama_item || it.item_id}</td>
                          <td className="py-2 px-2 text-center"><input type="number" value={it.jumlah} onChange={(e) => setTerimaItems((p) => p.map((r, j) => (j === i ? { ...r, jumlah: Number(e.target.value) } : r)))} className="w-16 text-center border rounded py-1" /></td>
                          <td className="py-2 px-2 text-right"><input type="number" value={it.harga_beli} onChange={(e) => setTerimaItems((p) => p.map((r, j) => (j === i ? { ...r, harga_beli: Number(e.target.value) } : r)))} className="w-24 text-right border rounded py-1" /></td>
                          <td className="py-2 px-3 text-right"><input type="number" value={it.harga_jual} onChange={(e) => setTerimaItems((p) => p.map((r, j) => (j === i ? { ...r, harga_jual: Number(e.target.value) } : r)))} className="w-24 text-right border rounded py-1" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button onClick={saveTerima} className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Simpan Pembelian &amp; Tambah Stok</button>
              </>
            )}
          </div>

          <div className="bg-white rounded-2xl border overflow-hidden">
            <div className="px-4 py-3 font-semibold text-sm border-b">Riwayat Pembelian Terbaru</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2 px-3 text-left">ID</th><th className="py-2 px-3 text-left">No. Faktur</th><th className="py-2 px-3 text-left">Tanggal</th><th className="py-2 px-3 text-left">Supplier</th><th className="py-2 px-3 text-right">Total</th><th className="py-2 px-3 text-center">Status</th></tr></thead>
              <tbody>
                {pembelianList.slice(0, 30).map((p) => (
                  <tr key={p.nomor} className="border-t">
                    <td className="py-2 px-3 font-mono">{p.pembelian_id}</td>
                    <td className="py-2 px-3">{p.nomor_faktur}</td>
                    <td className="py-2 px-3">{String(p.tgl_pembelian || '').slice(0, 10)}</td>
                    <td className="py-2 px-3">{p.nama_perusahaan || p.pemasok_id}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatRupiah(p.total_rupiah)}</td>
                    <td className="py-2 px-3 text-center">{p.status_pembayaran}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'retur' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border p-5 space-y-4">
            <select value={selectedSup} onChange={(e) => loadBsForSup(e.target.value)} className="w-full max-w-md px-3 py-2 border rounded-xl text-xs">
              <option value="">-- Pilih Supplier untuk Retur Barang BS --</option>
              {suppliers.map((s) => <option key={s.nomor} value={s.pemasok_id}>{s.nama_perusahaan}</option>)}
            </select>
            {bsItems.length > 0 && (
              <>
                <table className="w-full text-xs border rounded-xl overflow-hidden">
                  <thead className="bg-slate-50"><tr><th className="py-2 px-3 text-left">Barang</th><th className="py-2 px-2 text-right">Stok BS</th><th className="py-2 px-2 text-center">Qty Retur</th></tr></thead>
                  <tbody>
                    {bsItems.map((it, i) => (
                      <tr key={it.nomor} className="border-t">
                        <td className="py-2 px-3">{it.nama_item}</td>
                        <td className="py-2 px-2 text-right">{it.bs}</td>
                        <td className="py-2 px-2 text-center"><input type="number" max={it.bs} value={it.qty} onChange={(e) => setBsItems((p) => p.map((r, j) => (j === i ? { ...r, qty: Number(e.target.value) } : r)))} className="w-16 text-center border rounded py-1" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button onClick={saveRetur} className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Proses Retur BS</button>
              </>
            )}
          </div>
          <div className="bg-white rounded-2xl border overflow-hidden">
            <div className="px-4 py-3 font-semibold text-sm border-b">Riwayat Retur Pembelian</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50"><tr><th className="py-2 px-3 text-left">No. Retur</th><th className="py-2 px-3 text-left">Tanggal</th><th className="py-2 px-3 text-left">Produsen</th><th className="py-2 px-3 text-right">Total</th></tr></thead>
              <tbody>
                {returList.slice(0, 30).map((r) => (
                  <tr key={r.nomor} className="border-t">
                    <td className="py-2 px-3 font-mono">{r.nomor_faktur}</td>
                    <td className="py-2 px-3">{r.tanggal}</td>
                    <td className="py-2 px-3">{r.produsen}</td>
                    <td className="py-2 px-3 text-right">{formatRupiah(r.total_retur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
