'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Heart,
  Home,
  Lock,
  LogOut,
  MapPin,
  Package,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { cn } from '@/lib/format';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';

const ACCOUNT_LINKS = [
  { href: '/compte', label: 'Tableau de bord', icon: Home, exact: true },
  { href: '/compte/commandes', label: 'Mes commandes', icon: Package },
  { href: '/compte/favoris', label: 'Mes favoris', icon: Heart },
  { href: '/compte/informations', label: 'Mes informations', icon: UserIcon },
  { href: '/compte/adresses', label: 'Mes adresses', icon: MapPin },
  { href: '/compte/mot-de-passe', label: 'Modifier mon mot de passe', icon: Lock },
];

export function AccountShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthLoading, logout } = useStore();
  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    if (!isAuthLoading && !user && !isLoggingOutRef.current) {
      router.replace(`/compte/connexion?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthLoading, user, pathname, router]);

  const handleLogout = async () => {
    isLoggingOutRef.current = true;
    await logout();
    router.push('/');
  };

  return (
    <SiteShell>
      <PageHero
        title="Mon espace client"
        subtitle="Bienvenue dans votre espace Saniya Beauty. Gérez vos commandes, vos informations et vos favoris en toute simplicité."
        align="left"
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {isAuthLoading || !user ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center text-sm text-cocoa">
            Chargement de votre espace client...
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Sidebar */}
            <aside className="lg:col-span-3">
              <nav
                aria-label="Menu espace client"
                className="overflow-hidden rounded-2xl border border-border/80 bg-beige/55 p-3 shadow-sm"
              >
                <ul className="space-y-1">
                  {ACCOUNT_LINKS.map((item) => {
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={cn(
                            'flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition',
                            active
                              ? 'border border-sage/50 bg-green-pale font-semibold text-green-dark shadow-sm'
                              : 'text-brown hover:bg-offwhite/80',
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                  <li className="border-t border-border/60 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium text-brown transition hover:bg-pink-range/60 hover:text-red-800"
                    >
                      <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      <span>Se déconnecter</span>
                    </button>
                  </li>
                </ul>
              </nav>
            </aside>

            {/* Content */}
            <div className="lg:col-span-9">{children}</div>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
