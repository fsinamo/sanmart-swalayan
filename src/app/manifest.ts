import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sanmart Swalayan — POS & Inventori',
    short_name: 'Sanmart',
    description: 'Aplikasi web kasir (POS), inventori, mutasi, koreksi, stok opname, label harga, dan laporan Sanmart Swalayan.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#064e3b',
    theme_color: '#059669',
    lang: 'id',
    categories: ['business', 'productivity', 'shopping'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Kasir (POS)',
        short_name: 'Kasir',
        url: '/kasir',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Mutasi Barang',
        short_name: 'Mutasi',
        url: '/mutasi',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Stok Opname',
        short_name: 'Opname',
        url: '/stock-opname',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Label Harga',
        short_name: 'Label',
        url: '/label-harga',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
    ],
  };
}
