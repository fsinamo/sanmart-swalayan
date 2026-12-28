'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Truck,
  ArrowLeftRight,
  SlidersHorizontal,
  ClipboardCheck,
  Tag,
  BarChart3,
  Users,
  LogOut,
  Menu,
  X,
  Store,
  Boxes,
} from 'lucide-react';

interface UserInfo {
  id: number;
  username: string;
  role: string;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/kasir', label: 'Kasir (POS)', icon: ShoppingCart },
  { href: '/master', label: 'Master Data', icon: Package },
  { href: '/pembelian', label: 'PO & Pembelian', icon: Truck },
  { href: '/mutasi', label: 'Mutasi Barang', icon: ArrowLeftRight },
  { href: '/koreksi', label: 'Koreksi Stok', icon: SlidersHorizontal },
  { href: '/stock-opname', label: 'Stok Opname', icon: ClipboardCheck },
  { href: '/label-harga', label: 'Label Harga', icon: Tag },
  { href: '/laporan', label: 'Laporan', icon: BarChart3 },
  { href: '/users', label: 'User & Akses', icon: Users },
];

const MOBILE_TABS = [
  { href: '/dashboard', label: 'Beranda', icon: LayoutDashboard },
  { href: '/kasir', label: 'Kasir', icon: ShoppingCart },
  { href: '/master', label: 'Master', icon: Package },
  { href: '/stok', label: 'Stok', icon: Boxes },
];

export default function AppShell({ title, children }: { title: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => {
        if (r.status === 401) {
          router.replace('/');
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d?.user) setUser(d.user);
      })
      .catch(() => {});
  }, [router]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/');
  }

  const isStokActive =
    pathname.startsWith('/stok') ||
    pathname.startsWith('/mutasi') ||
    pathname.startsWith('/koreksi') ||
    pathname.startsWith('/stock-opname') ||
    pathname.startsWith('/label-harga');

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Backdrop overlay mobile saat drawer terbuka */}
      {open && (
        <div
          className="no-print fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Desktop / Drawer Mobile */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-72 lg:w-64 bg-brand-900 text-white transform transition-transform duration-200 ease-out lg:translate-x-0 lg:static flex flex-col pt-safe pb-safe shadow-2xl lg:shadow-none ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link href="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <div className="text-sm">Sanmart Swalayan</div>
              <div className="text-[11px] font-normal text-emerald-200">POS &amp; Back-Office</div>
            </div>
          </Link>
          <button
            className="lg:hidden p-2 -mr-2 rounded-lg hover:bg-white/10 active:bg-white/20"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition active:scale-[0.99] ${
                  active
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'text-emerald-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          {user && (
            <div className="px-3 py-2 mb-2 rounded-xl bg-white/10 text-xs">
              <div className="font-semibold text-white truncate">{user.username}</div>
              <div className="text-emerald-200">{user.role}</div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-emerald-100 hover:bg-red-500/20 hover:text-red-200 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-14 lg:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              className="lg:hidden p-2 -ml-1 rounded-xl hover:bg-slate-100 active:bg-slate-200"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5 text-slate-700" />
            </button>
            <h1 className="text-base lg:text-lg font-semibold text-slate-900 truncate">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <span className="lg:hidden px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                {user.role}
              </span>
            )}
            <div className="text-xs text-slate-500 hidden sm:block">
              Jl. Katamso No. 90, Bandung
            </div>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Bottom Navigation Bar khusus Mobile */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200 pb-safe">
        <div className="grid grid-cols-5 h-16">
          {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
            const active =
              href === '/stok' ? isStokActive : pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition active:bg-slate-100 ${
                  active ? 'text-brand-600' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            onClick={() => setOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 active:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
