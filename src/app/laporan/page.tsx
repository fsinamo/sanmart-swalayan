'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah, todayISO } from '@/lib/format';
import { Download, Printer } from 'lucide-react';

const TYPES = [
  ['penjualan-tanggal', 'Penjualan per Tanggal'],
  ['penjualan-detail', 'Penjualan Detail'],
  ['penjualan-jenis', 'Penjualan per Jenis'],
  ['penjualan-kasir', 'Penjualan per Kasir'],
  ['penjualan-supplier', 'Penjualan per Supplier'],
  ['ranking', 'Ranking Penjualan'],
  ['pembelian', 'Pembelian per Tanggal'],
  ['retur-kasir', 'Catatan Retur Kasir'],
  ['barang-bs', 'Data Barang BS'],
];

export default function LaporanPage() {
  const [type, setType] = useState('penjualan-tanggal');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(todayISO());
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch(`/api/laporan?type=${type}&from=${from}&to=${to}`);
      const d = await r.json();
      setRows(d.rows || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [type]);

  function exportCsv() {
    if (rows.length === 0) return;
    const cols = Object.keys(rows[0]);
    const csv = [
      cols.join(','),
      ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sanmart-${type}-${from}-${to}.csv`;
    a.click();
  }

  const cols = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <AppShell title="Laporan & Analisis">
      <div className="no-print bg-white rounded-2xl border p-4 mb-5 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Laporan</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className="px-3 py-2 border rounded-xl text-xs">
            {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Dari Tanggal</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-2 border rounded-xl text-xs" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Sampai Tanggal</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-2 border rounded-xl text-xs" />
        </div>
        <button onClick={load} className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Tampilkan</button>
        <button onClick={exportCsv} disabled={rows.length === 0} className="px-3.5 py-2 border rounded-xl text-xs inline-flex items-center gap-1.5 disabled:opacity-40">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
        <button onClick={() => window.print()} className="px-3.5 py-2 border rounded-xl text-xs inline-flex items-center gap-1.5">
          <Printer className="w-3.5 h-3.5" /> Cetak
        </button>
      </div>

      <div className="bg-white rounded-2xl border overflow-hidden">
        <div className="px-4 py-3 border-b text-xs text-slate-500 flex justify-between">
          <span>{TYPES.find((t) => t[0] === type)?.[1]} ({from} s/d {to})</span>
          <span>{loading ? 'Memuat...' : `${rows.length} baris`}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>{cols.map((c) => <th key={c} className="py-2.5 px-3 text-left uppercase">{c.replace(/_/g, ' ')}</th>)}</tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={Math.max(1, cols.length)} className="py-10 text-center text-slate-400">Tidak ada data pada rentang tanggal ini.</td></tr>
              ) : rows.map((r, i) => (
                <tr key={i} className="border-t hover:bg-slate-50">
                  {cols.map((c) => {
                    const v = r[c];
                    const isMoney = /total_penjualan|est_laba|total_disc|harga|total_rupiah|hrg/.test(c);
                    const isQty = /qty|jml|jumlah|bsjum/.test(c);
                    return (
                      <td key={c} className={`py-2 px-3 ${isMoney || isQty ? 'text-right tabular-nums' : ''}`}>
                        {isMoney ? formatRupiah(v) : isQty ? formatNumber(v) : String(v ?? '-')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
