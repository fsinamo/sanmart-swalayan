# Sanmart Swalayan Web (Next.js + Neon PostgreSQL + Vercel)

Porting aplikasi desktop **Sanmart Swalayan** (Delphi 7 `Inventory.dpr` & `Kasir.dpr` + MS Access `D:\db\Inventory.mdb`) ke aplikasi web full-stack modern yang siap di-deploy ke **Vercel** dengan database **Neon PostgreSQL**.

## Modul yang Diporting
- **Dashboard**: Omzet hari ini, jumlah transaksi, total SKU, stok di bawah minimum, nilai persediaan, produk terlaris, dan transaksi terakhir.
- **Kasir / Front Office (POS)**: Scan barcode / kode item, pencarian cepat (F8), harga grosir otomatis (`jumlah2` & `harga2`), diskon item dengan otorisasi supervisor (F9), retur/qty minus dengan otorisasi, cetak struk thermal 40 kolom, dan jurnal harian kasir (F10).
- **Master Data**: Barang & Jasa (filter stok menipis, tambah/edit), Jenis Barang, Pemasok/Supplier, Pelanggan.
- **PO & Pembelian**: Generate PO otomatis dari item di bawah stok minimum per supplier, penerimaan/pembelian ke Etalase atau Gudang, dan retur barang BS ke supplier.
- **Mutasi & Koreksi Stok**: Mutasi Gudang ↔ Etalase ↔ BS dan koreksi stok dengan riwayat lengkap.
- **Laporan**: Penjualan per Tanggal, Detail, per Jenis, per Kasir, per Supplier, Ranking Penjualan, Pembelian, Catatan Retur Kasir, Data Barang BS (lengkap dengan cetak & ekspor CSV).
- **User & Hak Akses**: Manajemen user & ganti password (terenkripsi bcrypt; akun dari tabel `YYY` ikut dimigrasikan menggunakan decoder `endekrip.pas`).

## Environment Variables (Vercel & Lokal)
```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
SESSION_SECRET=string-acak-minimal-32-karakter
```

## Migrasi Data dari `D:\db\Inventory.mdb`
1. Pastikan seluruh CSV hasil ekspor berada di folder (mis. `%TEMP%\sanmart_csv`).
2. Jalankan:
   ```bash
   npm install
   set DATABASE_URL=postgresql://...
   node scripts/migrate-csv.mjs "%TEMP%\sanmart_csv"
   ```
Skrip akan menerapkan `db/schema.sql` lalu mengimpor seluruh 216.702 baris data aktif secara bertahap (batch insert).

## Deployment ke Vercel
1. Push repository ini ke **GitHub**.
2. Di **Vercel**, pilih *Add New Project* dan impor repo GitHub tersebut.
3. Tambahkan environment variables `DATABASE_URL` (dari **Neon.tech**) dan `SESSION_SECRET`.
4. Klik **Deploy**.
