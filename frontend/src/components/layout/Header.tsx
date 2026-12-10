'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingCart,
  User as UserIcon,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { apiClient } from '@/lib/api-client';
import { formatPrice, cn } from '@/lib/format';
import type { SearchResponse } from '@/lib/types';

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cart, favoriteIds, openCartDrawer } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [boutiqueOpen, setBoutiqueOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const itemCount = cart?.itemCount ?? 0;

  useEffect(() => {
    setMobileOpen(false);
    setBoutiqueOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await apiClient.get<SearchResponse>(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
        );
        setSearchResults(res);
      } catch {
        setSearchResults(null);
      } finally {
        setIsSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    router.push(`/recherche?q=${encodeURIComponent(q)}`);
  };

  const navLinkClass = (active: boolean) =>
    cn(
      'relative py-1 text-[14px] font-semibold transition-colors whitespace-nowrap',
      active ? 'text-brown' : 'text-brown/80 hover:text-brown',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-cream/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Mobile burger + Logo */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu de navigation' : 'Ouvrir le menu de navigation'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-1.5 text-brown hover:bg-beige lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
          </button>

          <Link
            href="/"
            className="truncate whitespace-nowrap font-logo text-[15px] font-bold uppercase tracking-[0.16em] text-brown sm:text-xl sm:tracking-[0.26em]"
          >
            Saniya Beauty
          </Link>
        </div>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Navigation principale">
          <Link href="/" className={navLinkClass(pathname === '/')}>
            Accueil
            {pathname === '/' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>

          <div
            className="relative"
            onMouseEnter={() => setBoutiqueOpen(true)}
            onMouseLeave={() => setBoutiqueOpen(false)}
          >
            <Link
              href="/boutique"
              aria-expanded={boutiqueOpen}
              className={cn(navLinkClass(pathname === '/boutique'), 'inline-flex items-center gap-1')}
            >
              Boutique
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              {pathname === '/boutique' && (
                <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
              )}
            </Link>

            {boutiqueOpen && (
              <div className="absolute left-0 top-full pt-2">
                <div className="w-64 rounded-2xl border border-border/80 bg-offwhite p-3 shadow-sm">
                  <Link
                    href="/boutique"
                    className="block rounded-xl px-3 py-2 text-sm font-semibold text-brown hover:bg-beige"
                  >
                    Toute la boutique
                  </Link>
                  <div className="my-1.5 h-px bg-border/60" />
                  <Link
                    href="/boutique/corps"
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-pink-range/60"
                  >
                    <span className="font-medium text-brown">Gamme Corps</span>
                    <span className="block text-xs text-cocoa">Soin corporel nourrissant</span>
                  </Link>
                  <Link
                    href="/boutique/cheveux"
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-yellow-range/60"
                  >
                    <span className="font-medium text-brown">Gamme Cheveux</span>
                    <span className="block text-xs text-cocoa">Enrichis à l’huile de ricin</span>
                  </Link>
                  <Link
                    href="/boutique/pure"
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-green-range/60"
                  >
                    <span className="font-medium text-brown">Gamme Pure</span>
                    <span className="block text-xs text-cocoa">Beurres 100 % naturels</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Link href="/boutique/corps" className={navLinkClass(pathname === '/boutique/corps')}>
            Corps
            {pathname === '/boutique/corps' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>

          <Link href="/boutique/cheveux" className={navLinkClass(pathname === '/boutique/cheveux')}>
            Cheveux
            {pathname === '/boutique/cheveux' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>

          <Link href="/boutique/pure" className={navLinkClass(pathname === '/boutique/pure')}>
            Pure
            {pathname === '/boutique/pure' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>

          <Link href="/conseils" className={navLinkClass(pathname.startsWith('/conseils'))}>
            Conseils
            {pathname.startsWith('/conseils') && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>

          <Link href="/a-propos" className={navLinkClass(pathname === '/a-propos')}>
            À propos
            {pathname === '/a-propos' && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-green" />
            )}
          </Link>
        </nav>

        {/* Action Icons */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              title="Administration"
              className="hidden items-center gap-1 rounded-lg border border-sage/50 bg-green-pale px-2.5 py-1 text-xs font-medium text-green-dark hover:bg-sage/40 sm:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Admin</span>
            </Link>
          )}

          <button
            type="button"
            aria-label="Rechercher un produit ou un conseil"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
            className="rounded-full p-2 text-brown transition hover:bg-beige"
          >
            <Search className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <Link
            href={user ? '/compte' : '/compte/connexion'}
            aria-label={user ? 'Mon compte' : 'Se connecter à mon compte'}
            className="rounded-full p-2 text-brown transition hover:bg-beige"
          >
            <UserIcon className="h-5 w-5" strokeWidth={1.5} />
          </Link>

          <Link
            href={user ? '/compte/favoris' : '/favoris'}
            aria-label={
              favoriteIds.length > 0
                ? `Mes favoris (${favoriteIds.length} produit${favoriteIds.length > 1 ? 's' : ''})`
                : 'Mes favoris'
            }
            className="relative rounded-full p-2 text-brown transition hover:bg-beige"
          >
            <Heart className="h-5 w-5" strokeWidth={1.5} />
            {favoriteIds.length > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brown px-1 text-[10px] font-bold text-white">
                {favoriteIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={openCartDrawer}
            aria-label={`Ouvrir mon panier (${itemCount} article${itemCount > 1 ? 's' : ''})`}
            className="relative inline-flex items-center gap-1.5 rounded-full bg-green-pale/85 px-2.5 py-1.5 text-brown transition hover:bg-green-pale sm:px-3"
          >
            <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={1.5} />
            <span className="hidden text-xs font-semibold xl:inline">Panier</span>
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-green px-1 text-[11px] font-bold text-white">
              {itemCount}
            </span>
          </button>
        </div>
      </div>

      {/* Instant Search Overlay */}
      {searchOpen && (
        <div className="border-t border-border bg-offwhite/95 px-4 py-4 shadow-sm backdrop-blur-md">
          <div className="mx-auto max-w-3xl">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                <input
                  type="search"
                  autoFocus
                  aria-label="Rechercher un soin, un ingrédient ou un conseil"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un soin, un ingrédient, un conseil..."
                  className="w-full rounded-lg border border-border bg-cream/60 py-2.5 pl-10 pr-4 text-sm text-brown placeholder:text-cocoa/60 focus:border-green focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-green px-3.5 py-2.5 text-sm font-medium text-white hover:bg-green-dark sm:px-5"
              >
                OK
              </button>
              <button
                type="button"
                aria-label="Fermer la recherche"
                onClick={() => setSearchOpen(false)}
                className="rounded-full p-2 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </form>

            {isSearching && (
              <p className="mt-3 text-xs text-cocoa">Recherche en cours...</p>
            )}

            {searchResults && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-cocoa">
                    Produits ({searchResults.products.length})
                  </p>
                  {searchResults.products.length === 0 ? (
                    <p className="text-xs text-cocoa">Aucun produit trouvé.</p>
                  ) : (
                    <ul className="space-y-2">
                      {searchResults.products.slice(0, 4).map((p) => (
                        <li key={p.id}>
                          <Link
                            href={`/produit/${p.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-cream"
                          >
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg border border-border/60 bg-[#FBEBEC] object-contain p-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-brown">{p.name}</p>
                              <p className="text-xs font-semibold text-green">
                                {formatPrice(p.priceCents)}
                              </p>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-cocoa">
                    Conseils beauté ({searchResults.articles.length})
                  </p>
                  {searchResults.articles.length === 0 ? (
                    <p className="text-xs text-cocoa">Aucun article trouvé.</p>
                  ) : (
                    <ul className="space-y-2">
                      {searchResults.articles.slice(0, 4).map((a) => (
                        <li key={a.id}>
                          <Link
                            href={`/conseils/${a.category.slug}/${a.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="block rounded-xl p-2 hover:bg-cream"
                          >
                            <p className="truncate text-sm font-medium text-brown">{a.title}</p>
                            <p className="text-xs text-cocoa">{a.category.name}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-border bg-cream px-4 py-4 lg:hidden"
        >
          <nav aria-label="Navigation mobile" className="flex flex-col gap-1.5">
            {[
              { href: '/', label: 'Accueil' },
              { href: '/boutique', label: 'Toute la boutique' },
              { href: '/boutique/corps', label: 'Gamme Corps' },
              { href: '/boutique/cheveux', label: 'Gamme Cheveux' },
              { href: '/boutique/pure', label: 'Gamme Pure' },
              { href: '/conseils', label: 'Conseils & Journal beauté' },
              { href: '/a-propos', label: 'À propos' },
              { href: '/contact', label: 'Contact' },
              ...(user?.role === 'ADMIN' ? [{ href: '/admin', label: 'Back-office Admin' }] : []),
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'rounded-xl px-3 py-2 text-sm font-medium',
                  pathname === item.href
                    ? 'bg-green-pale text-green font-semibold'
                    : 'text-brown hover:bg-beige',
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-border/60" />
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openCartDrawer();
                }}
                className="rounded-xl bg-green-pale px-2.5 py-2 text-center text-xs font-semibold text-green-dark"
              >
                Panier ({itemCount})
              </button>
              <Link
                href={user ? '/compte/favoris' : '/favoris'}
                className="rounded-xl border border-border bg-offwhite px-2.5 py-2 text-center text-xs font-medium text-brown"
              >
                Favoris ({favoriteIds.length})
              </Link>
              <Link
                href={user ? '/compte' : '/compte/connexion'}
                className="rounded-xl border border-border bg-offwhite px-2.5 py-2 text-center text-xs font-medium text-brown"
              >
                {user ? 'Compte' : 'Connexion'}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
