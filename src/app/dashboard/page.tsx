'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Package, AlertTriangle, ShoppingBag, TrendingUp, ClipboardList, RefreshCw } from 'lucide-react';

interface DashboardData {
  kpi: {
    totalSku: number;
    stokMenipis: number;
    totalBs: number;
    nilaiPersediaan: number;
    trxHariIni: number;
    omzetHariIni: number;
    itemTerjualHariIni: number;
    poPending: number;
  };
  topItems: Array<{ item_id: string; nama_item: string; qty: string; total: string }>;
  recentTrx: Array<{ transaksi_id: string; employee_id: string; tgl_transaksi: string; total_rupiah: string; waktu: string }>;
  lowStock: Array<{ item_id: string; barcode: string; nama_item: string; jumlah: string; jumlah_di_gudang: string; minimum_jumlah: string }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch('/api/dashboard');
      if (r.ok) setData(await r.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const kpi = data?.kpi;

  return (
    <AppShell title="Dashboard Sanmart Swalayan">
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-slate-600">Ringkasan operasional toko & stok terkini.</p>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Omzet Hari Ini</span>
            <TrendingUp className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{formatRupiah(kpi?.omzetHariIni)}</div>
          <div className="text-xs text-slate-500 mt-1">
            {formatNumber(kpi?.trxHariIni)} transaksi &bull; {formatNumber(kpi?.itemTerjualHariIni)} item
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Total SKU Barang</span>
            <Package className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{formatNumber(kpi?.totalSku)}</div>
          <div className="text-xs text-slate-500 mt-1">
            Nilai stok: {formatRupiah(kpi?.nilaiPersediaan)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Stok di Bawah Minimum</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">{formatNumber(kpi?.stokMenipis)}</div>
          <Link href="/pembelian" className="text-xs text-brand-600 hover:underline mt-1 inline-block">
            Buat Pesanan Barang (PO) &rarr;
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>PO Belum Diterima / BS</span>
            <ClipboardList className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{formatNumber(kpi?.poPending)}</div>
          <div className="text-xs text-slate-500 mt-1">
            Total barang BS: {formatNumber(kpi?.totalBs)} unit
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 text-sm">Produk Terlaris (Historis)</h2>
            <Link href="/laporan" className="text-xs text-brand-600 hover:underline">Lihat Ranking</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3">Barang</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 pl-2 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {(data?.topItems || []).map((it) => (
                  <tr key={it.item_id} className="border-b border-slate-50">
                    <td className="py-2 pr-3 font-medium text-slate-800">{it.nama_item}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.qty)}</td>
                    <td className="py-2 pl-2 text-right tabular-nums">{formatRupiah(it.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 text-sm">Prioritas Restock (Stok Menipis)</h2>
            <Link href="/master" className="text-xs text-brand-600 hover:underline">Master Barang</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3">Barang</th>
                  <th className="py-2 px-2 text-right">Etalase</th>
                  <th className="py-2 px-2 text-right">Gudang</th>
                  <th className="py-2 pl-2 text-right">Min</th>
                </tr>
              </thead>
              <tbody>
                {(data?.lowStock || []).map((it) => (
                  <tr key={it.item_id} className="border-b border-slate-50">
                    <td className="py-2 pr-3 font-medium text-slate-800">{it.nama_item}</td>
                    <td className="py-2 px-2 text-right text-amber-600 font-semibold tabular-nums">{formatNumber(it.jumlah)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatNumber(it.jumlah_di_gudang)}</td>
                    <td className="py-2 pl-2 text-right tabular-nums">{formatNumber(it.minimum_jumlah)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="mt-6 bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-brand-600" />
            Transaksi Terakhir
          </h2>
          <Link href="/kasir" className="text-xs font-medium px-3 py-1.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700">
            Buka Kasir (POS)
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-3">No. Transaksi</th>
                <th className="py-2 px-2">Tanggal</th>
                <th className="py-2 px-2">Waktu</th>
                <th className="py-2 px-2">Kasir</th>
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentTrx || []).map((t, i) => (
                <tr key={t.transaksi_id + '-' + i} className="border-b border-slate-50">
                  <td className="py-2 pr-3 font-mono text-slate-700">{t.transaksi_id}</td>
                  <td className="py-2 px-2">{t.tgl_transaksi}</td>
                  <td className="py-2 px-2">{t.waktu || '-'}</td>
                  <td className="py-2 px-2">{t.employee_id}</td>
                  <td className="py-2 pl-2 text-right font-semibold tabular-nums">{formatRupiah(t.total_rupiah)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
