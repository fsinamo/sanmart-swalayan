'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      try {
        if (sessionStorage.getItem('sanmart_pwa_dismissed') !== '1') {
          setShowBanner(true);
        }
      } catch {
        setShowBanner(true);
      }
    };

    const onInstalled = () => {
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  }

  function dismiss() {
    setShowBanner(false);
    try {
      sessionStorage.setItem('sanmart_pwa_dismissed', '1');
    } catch {}
  }

  if (!showBanner || !deferredPrompt) return null;

  return (
    <div className="no-print fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-3 right-3 lg:left-auto lg:right-5 lg:w-80 z-50 bg-brand-900 text-white rounded-2xl shadow-xl border border-emerald-700 p-3.5 flex items-center gap-3">
      <img src="/icons/icon-192.png" alt="Sanmart" className="w-10 h-10 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold">Pasang Sanmart Swalayan</div>
        <div className="text-[11px] text-emerald-200 truncate">Akses cepat seperti aplikasi di HP/PC</div>
      </div>
      <button
        onClick={handleInstall}
        className="px-3 py-1.5 bg-brand-500 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0"
      >
        <Download className="w-3.5 h-3.5" /> Pasang
      </button>
      <button onClick={dismiss} className="p-1 text-emerald-200 hover:text-white shrink-0" aria-label="Tutup">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
