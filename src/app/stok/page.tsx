'use client';

import React from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { ArrowLeftRight, SlidersHorizontal, ClipboardCheck, Tag } from 'lucide-react';

export default function StokHubPage() {
  const cards = [
    { href: '/mutasi', title: 'Mutasi Barang', desc: 'Pemindahan stok batch 4 arah (Gudang ↔ Toko, Etalase ↔ BS) dengan bukti serah-terima.', icon: ArrowLeftRight },
    { href: '/koreksi', title: 'Koreksi Stok', desc: 'Penyesuaian stok langsung (batch) dengan otorisasi wajib user ADMIN & berita acara cetak.', icon: SlidersHorizontal },
    { href: '/stock-opname', title: 'Stok Opname', desc: 'Snapshot stok sistem, hitung fisik, selisih (variance), riwayat, dan update master stok.', icon: ClipboardCheck },
    { href: '/label-harga', title: 'Label Harga', desc: 'Antrean dan cetak label harga 3 kolom sesuai layout LabelHargaU Delphi 7.', icon: Tag },
  ];

  return (
    <AppShell title="Manajemen Stok & Label">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {cards.map(({ href, title, desc, icon: Icon }) => (
          <Link key={href} href={href} className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-brand-500 hover:shadow-sm transition flex gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-brand-600 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm text-slate-900">{title}</div>
              <p className="text-xs text-slate-500 mt-1">{desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
