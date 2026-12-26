import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sanmart Swalayan — Sistem Informasi Penjualan & POS',
  description: 'Aplikasi web kasir (POS), inventori, pengadaan, dan laporan Sanmart Swalayan.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
