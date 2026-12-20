'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { cn } from '@/lib/format';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, exact: true },
  { href: '/admin/produits', label: 'Produits', icon: ShoppingBag },
  { href: '/admin/demandes-stock', label: 'Alertes stock', icon: Bell },
  { href: '/admin/commandes', label: 'Commandes', icon: Package },
  { href: '/admin/avis', label: 'Avis clients', icon: Star },
  { href: '/admin/messages', label: 'Messages', icon: MessageSquare },
  { href: '/admin/newsletter', label: 'Newsletter', icon: Mail },
  { href: '/admin/articles', label: 'Articles', icon: BookOpen },
  { href: '/admin/faq', label: 'FAQ', icon: HelpCircle },
  { href: '/admin/pages', label: 'Pages légales', icon: FileText },
  { href: '/admin/promos', label: 'Coupons & Promos', icon: Tag },
  { href: '/admin/campagnes', label: 'Campagnes', icon: Megaphone },
  { href: '/admin/reglages', label: 'Réglages', icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthLoading, logout } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace(`/compte/connexion?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthLoading, user, pathname, router]);

  if (isAuthLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-sm text-brown/75">Vérification de vos droits d’accès...</p>
      </div>
    );
  }

  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
        <div className="max-w-md rounded-3xl border border-border/80 bg-offwhite p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-700" strokeWidth={1.5} />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-brown">
            Accès refusé (403)
          </h1>
          <p className="mt-2 text-sm text-cocoa">
            Cet espace est réservé aux administrateurs de Saniya Beauty.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
            >
              Retour au site
            </Link>
            <Link
              href="/compte"
              className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-brown hover:bg-beige"
            >
              Mon espace client
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-brown text-white lg:flex">
        <div className="border-b border-white/15 px-5 py-5">
          <Link
            href="/admin"
            className="font-logo text-lg font-bold uppercase tracking-[0.25em] text-white"
          >
            Saniya Beauty
          </Link>
          <p className="mt-1 text-xs text-white/70">Administration</p>
        </div>

        <nav aria-label="Menu administration" className="flex-1 space-y-1 overflow-y-auto p-3">
          {ADMIN_LINKS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-green text-white shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-white/15 p-3">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white/85 hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span>Retour au site</span>
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-white/85 hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header + Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-offwhite px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={sidebarOpen ? 'Fermer le menu administration' : 'Ouvrir le menu administration'}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg p-1.5 text-brown hover:bg-beige lg:hidden"
            >
              {sidebarOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
            </button>
            <span className="font-serif text-lg font-semibold text-brown">
              Back-office Saniya Beauty
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-cocoa">
            <span className="hidden sm:inline">
              {user.firstName} {user.lastName}
            </span>
            <Link
              href="/"
              className="rounded-lg border border-border px-3 py-1 font-medium text-brown hover:bg-beige"
            >
              Voir la boutique
            </Link>
          </div>
        </header>

        {sidebarOpen && (
          <nav className="border-b border-border bg-brown p-3 text-white lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {ADMIN_LINKS.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium',
                      active ? 'bg-green text-white' : 'text-white/85 hover:bg-white/10',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
