'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, Sparkles, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

interface SidebarProps {
  userName: string;
}

const navItems = [
  { href: '/clients', label: 'Clients', icon: Users },
  { href: '/ads/new', label: 'New ad', icon: Sparkles },
];

export function Sidebar({ userName }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <aside className="h-screen w-60 bg-sidebar-bg border-r border-border flex flex-col">
      <div className="px-5 py-5 border-b border-border">
        <p className="label-eyebrow">Internal Tool</p>
        <h2 className="font-display text-heading-md mt-1">
          Ad <em className="text-primary not-italic">Generator</em>
        </h2>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                isActive
                  ? 'bg-sidebar-active text-sidebar-text-active'
                  : 'text-sidebar-text hover:text-sidebar-text-active hover:bg-sidebar-hover'
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-3 border-t border-border">
        <div className="px-3 py-2 text-xs text-txt-tertiary truncate" title={userName}>
          {userName}
        </div>
        <button
          onClick={signOut}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-sidebar-text hover:text-sidebar-text-active hover:bg-sidebar-hover transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
