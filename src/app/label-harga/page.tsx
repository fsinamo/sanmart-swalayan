'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatRupiah } from '@/lib/format';
import { Tag, Plus, Trash2, Printer, Search } from 'lucide-react';

export default function LabelHargaPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [qtyCopy, setQtyCopy] = useState('1');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadQueue() {
    const r = await fetch('/api/label-harga');
    const d = await r.json();
    setItems(d.items || []);
  }

  useEffect(() => {
    loadQueue();
  }, []);

  async function searchBarang() {
    if (!q.trim()) return;
    setErr('');
    const r = await fetch(`/api/barang?q=${encodeURIComponent(q.trim())}&limit=15`);
    const d = await r.json();
    const list = d.items || [];
    setResults(list);
    if (list.length === 1 && (list[0].barcode === q.trim() || list[0].item_id.toLowerCase() === q.trim().toLowerCase())) {
      await addLabel(list[0].item_id);
      setResults([]);
      setQ('');
    }
  }

  async function addLabel(itemId: string) {
    setErr(''); setMsg('');
    const r = await fetch('/api/label-harga', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_id: itemId, qty_copy: Number(qtyCopy || 1) }),
    });
    const d = await r.json();
    if (!r.ok) { setErr(d.error || 'Gagal menambahkan label.'); return; }
    setItems(d.items || []);
    setMsg(`Label ${itemId} ditambahkan ke antrean cetak.`);
  }

  async function updateCopy(id: number, nextQty: number) {
    if (nextQty < 1) return;
    await fetch('/api/label-harga', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, qty_copy: nextQty }),
    });
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, qty_copy: nextQty } : x)));
  }

  async function removeItem(id: number) {
    await fetch(`/api/label-harga?id=${id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => x.id !== id));
  }

  async function clearAll() {
    if (!confirm('Kosongkan seluruh antrean cetak label harga?')) return;
    await fetch('/api/label-harga?clear=1', { method: 'DELETE' });
    setItems([]);
    setMsg('Antrean cetak label harga dikosongkan.');
  }

  // Expand items according to qty_copy for 3-column print layout matching LabelHargaU.dfm
  const expandedLabels: any[] = [];
  for (const it of items) {
    const cnt = Math.max(1, Number(it.qty_copy || 1));
    for (let i = 0; i < cnt; i++) {
      expandedLabels.push({ ...it, _k: `${it.id}-${i}` });
    }
  }

  return (
    <AppShell title="Label Harga">
      <div className="no-print space-y-5 mb-6">
        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <Tag className="w-4 h-4 text-brand-600" />
                Cetak Label Harga (Format 3 Kolom)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan <b>Kode Item</b>, <b>Barcode</b>, <b>Nama Barang</b>, dan <b>Harga Jual</b> dalam kotak 3 kolom per baris sesuai <code>LabelHargaU</code> Delphi 7.
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={clearAll} disabled={items.length === 0} className="px-3.5 py-2 border border-red-200 text-red-600 disabled:opacity-40 rounded-xl text-xs font-medium inline-flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> Kosongkan Antrean
              </button>
              <button onClick={() => window.print()} disabled={expandedLabels.length === 0} className="px-4 py-2 bg-brand-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Cetak {expandedLabels.length} Label
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchBarang()}
              placeholder="Cari nama barang, kode, atau scan barcode..."
              className="flex-1 min-w-[220px] max-w-md px-3 py-2 border border-slate-300 rounded-xl text-xs"
            />
            <label className="text-xs flex items-center gap-1.5">
              Copy:
              <input type="number" min="1" value={qtyCopy} onChange={(e) => setQtyCopy(e.target.value)} className="w-16 px-2 py-2 border rounded-xl text-xs text-center" />
            </label>
            <button onClick={searchBarang} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-medium inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Cari / Tambah
            </button>
          </div>

          {results.length > 0 && (
            <div className="border rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">Kode / Barcode</th>
                    <th className="py-2 px-3 text-left">Nama Barang</th>
                    <th className="py-2 px-3 text-right">Harga Jual</th>
                    <th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((it) => (
                    <tr key={it.nomor} className="border-t hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono">{it.item_id} <span className="text-slate-400">{it.barcode}</span></td>
                      <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                      <td className="py-2 px-3 text-right font-semibold">{formatRupiah(it.harga_jual)}</td>
                      <td className="py-2 px-3 text-center">
                        <button onClick={() => addLabel(it.item_id)} className="px-2.5 py-1 bg-brand-600 text-white rounded-lg text-[11px] font-medium inline-flex items-center gap-1">
                          <Plus className="w-3 h-3" /> Tambah
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Tabel Antrean */}
          <div className="border rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b text-xs font-semibold flex justify-between">
              <span>Antrean Cetak Label Harga</span>
              <span>{items.length} SKU &bull; {expandedLabels.length} lembar label</span>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50/60 text-slate-500">
                <tr>
                  <th className="py-2 px-3 text-left">Kode Item</th>
                  <th className="py-2 px-3 text-left">Barcode</th>
                  <th className="py-2 px-3 text-left">Nama Barang</th>
                  <th className="py-2 px-3 text-right">Harga Jual</th>
                  <th className="py-2 px-3 text-center">Copy</th>
                  <th className="py-2 px-3 text-center">Hapus</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">Antrean label kosong. Cari barang di atas untuk mulai mencetak.</td></tr>
                ) : items.map((it) => (
                  <tr key={it.id} className="border-t">
                    <td className="py-2 px-3 font-mono">{it.item_id}</td>
                    <td className="py-2 px-3 font-mono text-slate-500">{it.barcode || '-'}</td>
                    <td className="py-2 px-3 font-medium">{it.nama_item}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatRupiah(it.harga_jual)}</td>
                    <td className="py-2 px-3 text-center">
                      <input
                        type="number"
                        min="1"
                        value={it.qty_copy}
                        onChange={(e) => updateCopy(it.id, Number(e.target.value || 1))}
                        className="w-16 px-2 py-1 border rounded text-center"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button onClick={() => removeItem(it.id)} className="text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Area Preview & Cetak 3 Kolom Persis LabelHargaU.dfm */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 print:border-0 print:p-0 print:rounded-none">
        <div className="no-print text-xs font-semibold text-slate-500 mb-3">Preview Cetak (3 Kolom / Baris)</div>
        {expandedLabels.length === 0 ? (
          <div className="no-print py-10 text-center text-xs text-slate-400">Preview label harga akan tampil di sini.</div>
        ) : (
          <div className="grid grid-cols-3 gap-2 print:gap-1">
            {expandedLabels.map((lbl) => (
              <div
                key={lbl._k}
                className="border border-black p-2 bg-white flex flex-col justify-between min-h-[86px] break-inside-avoid"
              >
                <div className="text-[11px] font-mono leading-tight text-slate-900">{lbl.item_id}</div>
                <div className="text-[10px] font-mono leading-tight text-slate-700">{lbl.barcode || '\u00A0'}</div>
                <div className="text-[11px] leading-tight text-slate-900 truncate font-medium">{lbl.nama_item}</div>
                <div className="text-[15px] font-bold leading-tight text-black mt-0.5">{formatRupiah(lbl.harga_jual)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
