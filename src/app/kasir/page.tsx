'use client';

import React, { useEffect, useRef, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatNumber, formatRupiah, terbilang } from '@/lib/format';
import { Search, Trash2, Printer, Percent, FileText, ShoppingCart, ShieldCheck } from 'lucide-react';

interface Product {
  nomor: number;
  item_id: string;
  barcode: string;
  nama_item: string;
  satuan: string;
  jumlah: number;
  harga_beli: number;
  harga_jual: number;
  jumlah2: number;
  harga2: number;
}

interface CartRow {
  item_id: string;
  barcode: string;
  nama_item: string;
  qty: number;
  harga_beli: number;
  harga_jual: number;
  disc: number;
}

interface ReceiptData {
  transaksi_id: string;
  kasir: string;
  tgl_transaksi: string;
  waktu: string;
  subtotal: number;
  total_disc: number;
  total_harga: number;
  bayar: number;
  kembalian: number;
  items: CartRow[];
}

interface JournalData {
  kasir: string;
  tanggal: string;
  totalTransaksi: number;
  totalItem: number;
  totalDisc: number;
  totalPenjualan: number;
  recent: Array<{ transaksi_id: string; total_rupiah: number; waktu: string }>;
}

export default function KasirPage() {
  const [code, setCode] = useState('');
  const [qty, setQty] = useState('1');
  const [cart, setCart] = useState<CartRow[]>([]);
  const [bayar, setBayar] = useState('');
  const [metode, setMetode] = useState('Tunai');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findResults, setFindResults] = useState<Product[]>([]);
  const [showAuth, setShowAuth] = useState<null | 'discount' | 'minus'>(null);
  const [supUser, setSupUser] = useState('');
  const [supPass, setSupPass] = useState('');
  const [discItemId, setDiscItemId] = useState('');
  const [discAmount, setDiscAmount] = useState('');
  const [authorizedSupervisor, setAuthorizedSupervisor] = useState<string | null>(null);
  const [journal, setJournal] = useState<JournalData | null>(null);

  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    codeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F8') { e.preventDefault(); setShowFind(true); }
      if (e.key === 'F9') { e.preventDefault(); setShowAuth('discount'); }
      if (e.key === 'F10') { e.preventDefault(); loadJournal(); }
      if (e.key === 'F3') { e.preventDefault(); codeRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const subtotal = cart.reduce((s, r) => s + r.qty * r.harga_jual, 0);
  const totalDisc = cart.reduce((s, r) => s + r.disc, 0);
  const totalHarga = subtotal - totalDisc;
  const kembalian = Math.max(0, Number(bayar || 0) - totalHarga);

  function addProductToCart(p: Product, quantity: number) {
    const unitPrice =
      Number(p.jumlah2) > 0 && quantity >= Number(p.jumlah2) && Number(p.harga2) > 0
        ? Number(p.harga2)
        : Number(p.harga_jual);
    setCart((prev) => {
      const idx = prev.findIndex((r) => r.item_id === p.item_id && r.harga_jual === unitPrice);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + quantity };
        return next;
      }
      return [
        ...prev,
        {
          item_id: p.item_id,
          barcode: p.barcode,
          nama_item: p.nama_item,
          qty: quantity,
          harga_beli: Number(p.harga_beli),
          harga_jual: unitPrice,
          disc: 0,
        },
      ];
    });
    setCode('');
    setQty('1');
    setMsg(`Ditambahkan: ${p.nama_item}`);
    setErr('');
    codeRef.current?.focus();
  }

  async function handleScan(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const trimmed = code.trim();
    const parsedQty = Number(qty || 1);
    if (!trimmed) return;
    if (parsedQty < 0 && !authorizedSupervisor) {
      setShowAuth('minus');
      return;
    }
    const r = await fetch(`/api/barang?exact=${encodeURIComponent(trimmed)}`);
    const d = await r.json();
    if (!d.items || d.items.length === 0) {
      setErr(`Kode / barcode "${trimmed}" tidak ditemukan.`);
      return;
    }
    addProductToCart(d.items[0], parsedQty);
  }

  async function searchFind(q: string) {
    setFindQuery(q);
    const r = await fetch(`/api/barang?q=${encodeURIComponent(q)}&limit=25`);
    const d = await r.json();
    setFindResults(d.items || []);
  }

  async function handleAuthorize(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const r = await fetch('/api/kasir/verify-supervisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: supUser, password: supPass, action: showAuth }),
    });
    const d = await r.json();
    if (!r.ok) {
      setErr(d.error || 'Otorisasi ditolak.');
      return;
    }
    if (showAuth === 'discount' && discItemId) {
      setCart((prev) =>
        prev.map((row) =>
          row.item_id === discItemId ? { ...row, disc: Number(discAmount || 0) } : row
        )
      );
      setMsg(`Diskon diterapkan oleh ${d.supervisor}.`);
    } else if (showAuth === 'minus') {
      setAuthorizedSupervisor(d.supervisor);
      setMsg(`Mode retur/minus diizinkan oleh ${d.supervisor}.`);
    }
    setSupUser('');
    setSupPass('');
    setDiscAmount('');
    setShowAuth(null);
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    const paid = Number(bayar || totalHarga);
    if (metode === 'Tunai' && paid < totalHarga) {
      setErr('Nominal bayar kurang dari total belanja.');
      return;
    }
    const r = await fetch('/api/kasir/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart,
        bayar: paid,
        metode_bayar: metode,
        supervisor: authorizedSupervisor,
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      setErr(d.error || 'Gagal menyimpan transaksi.');
      return;
    }
    setReceipt(d);
    setCart([]);
    setBayar('');
    setAuthorizedSupervisor(null);
    setMsg(`Transaksi ${d.transaksi_id} tersimpan! Kembali: ${formatRupiah(d.kembalian)}`);
    codeRef.current?.focus();
  }

  async function loadJournal() {
    const r = await fetch('/api/kasir/struk?mode=journal');
    if (r.ok) setJournal(await r.json());
  }

  return (
    <AppShell title="Kasir / Front Office (POS)">
      <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Kiri: Input & Keranjang */}
        <div className="lg:col-span-2 space-y-4">
          <form onSubmit={handleScan} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-end">
            <div className="w-24">
              <label className="block text-xs font-medium text-slate-600 mb-1">Qty</label>
              <input
                type="number"
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-center"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">Scan Barcode / Kode Item (F3)</label>
              <input
                ref={codeRef}
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Scan barcode atau ketik kode lalu Enter..."
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <button type="submit" className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-semibold">
              Tambah
            </button>
            <button
              type="button"
              onClick={() => { setShowFind(true); searchFind(''); }}
              className="px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <Search className="w-4 h-4" /> Cari (F8)
            </button>
          </form>

          {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
          {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-sm flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-brand-600" /> Keranjang ({cart.length} item)
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => { setDiscItemId(cart[0]?.item_id || ''); setShowAuth('discount'); }}
                  disabled={cart.length === 0}
                  className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Percent className="w-3.5 h-3.5" /> Diskon (F9)
                </button>
                <button
                  onClick={loadJournal}
                  className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" /> Jurnal (F10)
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Barang</th>
                    <th className="py-2.5 px-2 text-right">Harga</th>
                    <th className="py-2.5 px-2 text-center">Qty</th>
                    <th className="py-2.5 px-2 text-right">Diskon</th>
                    <th className="py-2.5 px-3 text-right">Subtotal</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                        Scan barcode atau tekan F8 untuk mencari barang.
                      </td>
                    </tr>
                  ) : (
                    cart.map((row, idx) => (
                      <tr key={row.item_id + '-' + idx} className="border-t border-slate-100">
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{row.nama_item}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{row.item_id} {row.barcode}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">{formatRupiah(row.harga_jual)}</td>
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            step="any"
                            value={row.qty}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setCart((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: v } : r)));
                            }}
                            className="w-16 text-center border border-slate-200 rounded-lg py-1 text-xs font-semibold"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-right text-amber-600 tabular-nums">
                          {row.disc > 0 ? '-' + formatRupiah(row.disc) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                          {formatRupiah(row.qty * row.harga_jual - row.disc)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button onClick={() => setCart((p) => p.filter((_, i) => i !== idx))} className="text-red-500 hover:text-red-700 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Kanan: Pembayaran */}
        <div className="space-y-4">
          <div className="bg-brand-900 text-white rounded-2xl p-5">
            <div className="text-xs text-emerald-200 mb-1">TOTAL BELANJA</div>
            <div className="text-4xl font-bold tabular-nums">{formatRupiah(totalHarga)}</div>
            {totalDisc > 0 && (
              <div className="text-xs text-emerald-200 mt-2">
                Subtotal: {formatRupiah(subtotal)} &bull; Diskon: {formatRupiah(totalDisc)}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Metode Pembayaran</label>
              <select
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              >
                <option value="Tunai">Tunai</option>
                <option value="QRIS">QRIS</option>
                <option value="Debit">Kartu Debit</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Uang Bayar</label>
              <input
                type="number"
                value={bayar}
                onChange={(e) => setBayar(e.target.value)}
                placeholder={String(totalHarga || 0)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-lg font-bold text-right tabular-nums"
              />
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {[totalHarga, 50000, 100000].map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setBayar(String(Math.max(0, v)))}
                    className="py-1 text-xs rounded-lg bg-slate-100 hover:bg-slate-200 font-medium"
                  >
                    {i === 0 ? 'Uang Pas' : formatNumber(v)}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Kembalian</span>
              <span className="text-xl font-bold text-brand-700 tabular-nums">{formatRupiah(kembalian)}</span>
            </div>
            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm disabled:opacity-40 transition"
            >
              Simpan &amp; Cetak Struk
            </button>
            {receipt && (
              <button
                onClick={() => window.print()}
                className="w-full py-2 rounded-xl border border-slate-300 text-slate-700 font-medium text-xs inline-flex items-center justify-center gap-1.5 hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" /> Cetak Ulang Struk Terakhir
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal Cari Barang (F8) */}
      {showFind && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b flex items-center gap-3">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={findQuery}
                onChange={(e) => searchFind(e.target.value)}
                placeholder="Ketik nama barang, kode, atau barcode..."
                className="flex-1 text-sm focus:outline-none"
              />
              <button onClick={() => setShowFind(false)} className="text-xs text-slate-500 hover:text-slate-800">Tutup</button>
            </div>
            <div className="overflow-y-auto flex-1">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2 px-3 text-left">Kode / Barcode</th>
                    <th className="py-2 px-3 text-left">Nama Barang</th>
                    <th className="py-2 px-2 text-right">Stok</th>
                    <th className="py-2 px-3 text-right">Harga</th>
                    <th className="py-2 px-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {findResults.map((p) => (
                    <tr key={p.nomor} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono">{p.item_id}<div className="text-[10px] text-slate-400">{p.barcode}</div></td>
                      <td className="py-2 px-3 font-medium">{p.nama_item}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatNumber(p.jumlah)}</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatRupiah(p.harga_jual)}</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          onClick={() => { addProductToCart(p, Number(qty || 1)); setShowFind(false); }}
                          className="px-2.5 py-1 rounded-lg bg-brand-600 text-white font-medium"
                        >
                          Pilih
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Otorisasi Supervisor */}
      {showAuth && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleAuthorize} className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              {showAuth === 'discount' ? 'Otorisasi Diskon Item' : 'Otorisasi Retur / Qty Minus'}
            </h3>
            {showAuth === 'discount' && (
              <>
                <select value={discItemId} onChange={(e) => setDiscItemId(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs">
                  {cart.map((c) => <option key={c.item_id} value={c.item_id}>{c.nama_item}</option>)}
                </select>
                <input type="number" placeholder="Nominal Diskon (Rp)" value={discAmount} onChange={(e) => setDiscAmount(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs" required />
              </>
            )}
            <input type="text" placeholder="Username Supervisor" value={supUser} onChange={(e) => setSupUser(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input type="password" placeholder="Password Supervisor" value={supPass} onChange={(e) => setSupPass(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAuth(null)} className="px-3 py-1.5 text-xs rounded-lg border">Batal</button>
              <button type="submit" className="px-3 py-1.5 text-xs rounded-lg bg-brand-600 text-white font-semibold">Otorisasi</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Jurnal Harian Kasir */}
      {journal && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-3">
            <h3 className="font-bold text-base">Jurnal Harian Kasir</h3>
            <div className="text-xs space-y-1.5 bg-slate-50 p-4 rounded-xl">
              <div className="flex justify-between"><span>Kasir</span><b>{journal.kasir}</b></div>
              <div className="flex justify-between"><span>Tanggal</span><b>{journal.tanggal}</b></div>
              <div className="flex justify-between"><span>Total Transaksi</span><b>{formatNumber(journal.totalTransaksi)}</b></div>
              <div className="flex justify-between"><span>Total Item Terjual</span><b>{formatNumber(journal.totalItem)}</b></div>
              <div className="flex justify-between"><span>Total Diskon</span><b>{formatRupiah(journal.totalDisc)}</b></div>
              <div className="flex justify-between text-sm pt-2 border-t"><span>Total Penjualan</span><b>{formatRupiah(journal.totalPenjualan)}</b></div>
              <div className="text-[11px] text-slate-500 italic">({terbilang(journal.totalPenjualan)} rupiah)</div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => window.print()} className="px-3 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Cetak</button>
              <button onClick={() => setJournal(null)} className="px-3 py-1.5 text-xs rounded-lg bg-brand-600 text-white">Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* Struk Thermal 40-Kolom (Hanya saat print) */}
      {receipt && (
        <div className="print-only thermal-receipt mx-auto p-2">
          <div className="text-center font-bold">SANMART SWALAYAN</div>
          <div className="text-center">JL. KATAMSO NO. 90 BANDUNG</div>
          <div className="text-center">Tlp. 70723567, 7214067, 4213075</div>
          <div>========================================</div>
          <div>No: {receipt.transaksi_id}</div>
          <div>Tgl: {receipt.tgl_transaksi} {receipt.waktu}</div>
          <div>Kasir: {receipt.kasir}</div>
          <div>----------------------------------------</div>
          {receipt.items.map((it, i) => (
            <div key={i} className="mb-1">
              <div>{it.item_id} {it.nama_item}</div>
              <div className="flex justify-between">
                <span>{it.qty} x {formatNumber(it.harga_jual)}</span>
                <span>{formatNumber(it.qty * it.harga_jual - it.disc)}</span>
              </div>
              {it.disc > 0 && <div className="text-right">Disc: -{formatNumber(it.disc)}</div>}
            </div>
          ))}
          <div>----------------------------------------</div>
          <div className="flex justify-between"><span>Sub Total</span><span>{formatRupiah(receipt.subtotal)}</span></div>
          {receipt.total_disc > 0 && <div className="flex justify-between"><span>Diskon</span><span>-{formatRupiah(receipt.total_disc)}</span></div>}
          <div className="flex justify-between font-bold"><span>TOTAL</span><span>{formatRupiah(receipt.total_harga)}</span></div>
          <div className="flex justify-between"><span>Bayar</span><span>{formatRupiah(receipt.bayar)}</span></div>
          <div className="flex justify-between"><span>Kembali</span><span>{formatRupiah(receipt.kembalian)}</span></div>
          <div>========================================</div>
          <div className="text-center">TERIMA KASIH</div>
          <div className="text-center">ATAS KUNJUNGAN ANDA</div>
        </div>
      )}
    </AppShell>
  );
}
