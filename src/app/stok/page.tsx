'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber } from '@/lib/format';

export default function StokPage() {
  const [mutasiHist, setMutasiHist] = useState<any[]>([]);
  const [koreksiHist, setKoreksiHist] = useState<any[]>([]);
  const [itemCode, setItemCode] = useState('');
  const [foundItem, setFoundItem] = useState<any>(null);
  const [jenis, setJenis] = useState('G2E');
  const [qty, setQty] = useState('1');
  const [korEta, setKorEta] = useState('0');
  const [korGud, setKorGud] = useState('0');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const [m, k] = await Promise.all([fetch('/api/stok/mutasi'), fetch('/api/stok/koreksi')]);
    setMutasiHist((await m.json()).items || []);
    setKoreksiHist((await k.json()).items || []);
  }
  useEffect(() => { load(); }, []);

  async function cari() {
    setErr('');
    const r = await fetch(`/api/barang?exact=${encodeURIComponent(itemCode.trim())}`);
    const d = await r.json();
    if (!d.items?.[0]) { setErr('Barang tidak ditemukan.'); setFoundItem(null); return; }
    const it = d.items[0];
    setFoundItem(it);
    setKorEta(String(it.jumlah));
    setKorGud(String(it.jumlah_di_gudang));
  }

  async function submitMutasi(e: React.FormEvent) {
    e.preventDefault();
    if (!foundItem) return;
    setErr(''); setMsg('');
    const r = await fetch('/api/stok/mutasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_id: foundItem.item_id, jenis, jumlah: Number(qty) }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg('Mutasi stok berhasil diproses.');
    load();
    cari();
  }

  async function submitKoreksi(e: React.FormEvent) {
    e.preventDefault();
    if (!foundItem) return;
    setErr(''); setMsg('');
    const r = await fetch('/api/stok/koreksi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_id: foundItem.item_id, koreksi: Number(korEta), koreksi_gudang: Number(korGud) }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg('Koreksi stok berhasil disimpan.');
    load();
    cari();
  }

  return (
    <AppShell title="Mutasi & Koreksi Stok">
      {err && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

      <div className="bg-white rounded-2xl border p-5 mb-6 space-y-4">
        <div className="flex gap-2 max-w-md">
          <input value={itemCode} onChange={(e) => setItemCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && cari()} placeholder="Kode Item atau Barcode..." className="flex-1 px-3 py-2 border rounded-xl text-xs" />
          <button onClick={cari} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium">Cari</button>
        </div>

        {foundItem && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <form onSubmit={submitMutasi} className="p-4 rounded-xl bg-slate-50 space-y-3">
              <div className="font-semibold text-sm">{foundItem.nama_item}</div>
              <div className="text-xs text-slate-500">Etalase: <b>{formatNumber(foundItem.jumlah)}</b> &bull; Gudang: <b>{formatNumber(foundItem.jumlah_di_gudang)}</b> &bull; BS: <b>{formatNumber(foundItem.bs)}</b></div>
              <select value={jenis} onChange={(e) => setJenis(e.target.value)} className="w-full px-3 py-2 border bg-white rounded-xl text-xs">
                <option value="G2E">Gudang &rarr; Etalase</option>
                <option value="E2G">Etalase &rarr; Gudang</option>
                <option value="E2B">Etalase &rarr; BS (Rusak)</option>
                <option value="G2B">Gudang &rarr; BS (Rusak)</option>
              </select>
              <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 border bg-white rounded-xl text-xs" placeholder="Jumlah mutasi" />
              <button className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Proses Mutasi</button>
            </form>

            <form onSubmit={submitKoreksi} className="p-4 rounded-xl bg-amber-50 space-y-3">
              <div className="font-semibold text-sm text-amber-900">Koreksi Stok Langsung</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label>Etalase Baru<input type="number" value={korEta} onChange={(e) => setKorEta(e.target.value)} className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" /></label>
                <label>Gudang Baru<input type="number" value={korGud} onChange={(e) => setKorGud(e.target.value)} className="w-full mt-1 px-3 py-2 border bg-white rounded-xl" /></label>
              </div>
              <button className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-semibold">Simpan Koreksi</button>
            </form>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border overflow-hidden">
          <div className="px-4 py-3 font-semibold text-sm border-b">Riwayat Mutasi Terbaru</div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50"><tr><th className="py-2 px-3 text-left">Barang</th><th className="py-2 px-2 text-right">Qty</th><th className="py-2 px-2">Jenis</th><th className="py-2 px-3">Petugas</th></tr></thead>
            <tbody>
              {mutasiHist.slice(0, 25).map((m) => (
                <tr key={m.nomor} className="border-t">
                  <td className="py-2 px-3">{m.nama_item}</td>
                  <td className="py-2 px-2 text-right font-semibold">{formatNumber(m.jumlah)}</td>
                  <td className="py-2 px-2">{m.jenis}</td>
                  <td className="py-2 px-3">{m.diserahkan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-white rounded-2xl border overflow-hidden">
          <div className="px-4 py-3 font-semibold text-sm border-b">Riwayat Koreksi Stok Terbaru</div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50"><tr><th className="py-2 px-3 text-left">Barang</th><th className="py-2 px-2 text-right">Eta Lama&rarr;Baru</th><th className="py-2 px-2 text-right">Gud Lama&rarr;Baru</th><th className="py-2 px-3">Oleh</th></tr></thead>
            <tbody>
              {koreksiHist.slice(0, 25).map((k) => (
                <tr key={k.nomor} className="border-t">
                  <td className="py-2 px-3">{k.nama_item}</td>
                  <td className="py-2 px-2 text-right">{k.jumlah}&rarr;{k.koreksi}</td>
                  <td className="py-2 px-2 text-right">{k.jumlah_gudang}&rarr;{k.koreksi_gudang}</td>
                  <td className="py-2 px-3">{k.koreksi_oleh}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
