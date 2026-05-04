'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastKeyRef = useRef<string | null>(null);

  function clearAll() {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  function start() {
    clearAll();
    setVisible(true);
    setProgress(8);
    const tick = () => {
      setProgress((p) => {
        if (p >= 85) return p;
        const next = p + (0.6 + Math.random() * 1.2);
        return Math.min(next, 85);
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function finish() {
    clearAll();
    setProgress(100);
    timers.current.push(
      setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220)
    );
  }

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest('a') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) return;
        const samePath =
          url.pathname === window.location.pathname && url.search === window.location.search;
        if (samePath) return;
      } catch {
        return;
      }
      start();
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    const key = `${pathname}?${searchParams?.toString() ?? ''}`;
    if (lastKeyRef.current !== null && lastKeyRef.current !== key) {
      finish();
    }
    lastKeyRef.current = key;
    return () => {
      clearAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  if (!visible && progress === 0) return null;

  return (
    <div aria-hidden className="fixed top-0 left-0 right-0 z-[100] h-[2px] pointer-events-none">
      <div
        className="h-full"
        style={{
          width: `${progress}%`,
          backgroundImage: 'linear-gradient(to right, var(--accent), var(--accent-hover), var(--accent))',
          boxShadow: '0 0 8px var(--accent-glow)',
          transition: 'width 180ms ease-out, opacity 220ms ease-out',
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}
