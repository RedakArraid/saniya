'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  apiClient,
  clearGuestCartToken,
  writeGuestCartToken,
} from '@/lib/api-client';
import type { Cart, ProductCard, PublicSettings, User } from '@/lib/types';

const GUEST_FAVORITES_KEY = 'saniya_guest_favorites';
const CART_SYNC_STORAGE_KEY = 'saniya_cart_sync';

interface StoreContextValue {
  user: User | null;
  isAuthLoading: boolean;
  refetchUser: () => Promise<void>;
  logout: () => Promise<void>;
  cart: Cart | null;
  isCartLoading: boolean;
  isCartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  addToCart: (
    productId: string,
    quantity?: number,
    options?: { openDrawer?: boolean; variantId?: string },
  ) => Promise<void>;
  updateCartItem: (productId: string, quantity: number) => Promise<void>;
  removeCartItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyPromo: (code: string) => Promise<void>;
  removePromo: () => Promise<void>;
  favoriteIds: string[];
  favorites: ProductCard[];
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string, productName?: string) => Promise<void>;
  settings: PublicSettings;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readGuestFavoriteIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeGuestFavoriteIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage quota errors
  }
}

export function StoreProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings: PublicSettings;
}) {
  const queryClient = useQueryClient();
  const [guestFavIds, setGuestFavIds] = useState<string[]>([]);
  const [mergedForUser, setMergedForUser] = useState<string | null>(null);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  const openCartDrawer = useCallback(() => setIsCartDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setIsCartDrawerOpen(false), []);

  useEffect(() => {
    setGuestFavIds(readGuestFavoriteIds());
  }, []);

  const syncCartState = useCallback(
    (updated: Cart) => {
      queryClient.setQueryData(['cart'], updated);
      if (updated.cartToken) {
        writeGuestCartToken(updated.cartToken);
      } else {
        clearGuestCartToken();
      }
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CART_SYNC_STORAGE_KEY, String(Date.now()));
        } catch {
          // ignore storage errors
        }
      }
    },
    [queryClient],
  );

  const settingsQuery = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => apiClient.get<PublicSettings>('/api/settings/public'),
    initialData: initialSettings,
    staleTime: 60_000,
    retry: false,
  });

  const userQuery = useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<{ user: User }>('/api/auth/me');
        return res.user ?? null;
      } catch {
        return null;
      }
    },
    staleTime: 30_000,
    retry: false,
  });

  const user = userQuery.data ?? null;

  const cartQuery = useQuery({
    queryKey: ['cart'],
    queryFn: async () => {
      const data = await apiClient.get<Cart>('/api/cart');
      if (data.cartToken) {
        writeGuestCartToken(data.cartToken);
      } else {
        clearGuestCartToken();
      }
      return data;
    },
    enabled: userQuery.isFetched,
    staleTime: 5_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  useEffect(() => {
    if (!userQuery.isFetched) return;
    const currentUserId = user?.id ?? null;
    if (
      prevUserIdRef.current !== undefined &&
      prevUserIdRef.current !== currentUserId
    ) {
      if (currentUserId) {
        clearGuestCartToken();
      }
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    }
    prevUserIdRef.current = currentUserId;
  }, [userQuery.isFetched, user?.id, queryClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === CART_SYNC_STORAGE_KEY ||
        event.key === 'saniya_cart_token'
      ) {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
      }
    };
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('storage', onStorage);
    };
  }, [queryClient]);

  const favoritesQuery = useQuery({
    queryKey: ['favorites', user?.id ?? 'guest'],
    queryFn: async () => {
      if (!user) return [] as ProductCard[];
      try {
        return await apiClient.get<ProductCard[]>('/api/favorites');
      } catch {
        return [] as ProductCard[];
      }
    },
    enabled: Boolean(user),
    staleTime: 30_000,
    retry: false,
  });

  // Merge guest favorites automatically when authenticated
  useEffect(() => {
    if (!user) {
      setMergedForUser(null);
      return;
    }
    if (mergedForUser === user.id) return;
    const localIds = readGuestFavoriteIds();
    if (localIds.length > 0) {
      setMergedForUser(user.id);
      apiClient
        .post<ProductCard[]>('/api/favorites/merge', { productIds: localIds })
        .then((merged) => {
          writeGuestFavoriteIds([]);
          setGuestFavIds([]);
          queryClient.setQueryData(['favorites', user.id], merged);
        })
        .catch(() => {
          // keep local if merge failed
        });
    } else {
      setMergedForUser(user.id);
    }
  }, [user, mergedForUser, queryClient]);

  const refetchUser = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth-me'] });
    await queryClient.invalidateQueries({ queryKey: ['cart'] });
    await queryClient.invalidateQueries({ queryKey: ['favorites'] });
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/api/auth/logout');
    } catch {
      // ignore
    }
    clearGuestCartToken();
    queryClient.setQueryData(['auth-me'], null);
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['favorites'] });
    toast.success('Vous êtes déconnecté(e).');
  }, [queryClient]);

  const addMutation = useMutation({
    mutationFn: ({
      productId,
      quantity,
      variantId,
    }: {
      productId: string;
      quantity: number;
      variantId?: string;
    }) =>
      apiClient.post<Cart>('/api/cart/items', {
        productId,
        quantity,
        ...(variantId ? { variantId } : {}),
      }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
      toast.success('Ajouté au panier');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible d’ajouter au panier');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      apiClient.patch<Cart>(`/api/cart/items/${productId}`, { quantity }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de modifier la quantité');
    },
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => apiClient.delete<Cart>(`/api/cart/items/${productId}`),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
      toast.success('Produit retiré du panier');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de retirer le produit');
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => apiClient.delete<Cart>('/api/cart'),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
      toast.success('Panier vidé');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de vider le panier');
    },
  });

  const applyPromoMutation = useMutation({
    mutationFn: (code: string) => apiClient.post<Cart>('/api/cart/promo', { code }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
      toast.success('Code promo appliqué !');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Code promo invalide');
    },
  });

  const removePromoMutation = useMutation({
    mutationFn: () => apiClient.delete<Cart>('/api/cart/promo'),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
    },
    onSuccess: (updated) => {
      syncCartState(updated);
      toast.success('Code promo retiré');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erreur lors du retrait du code promo');
    },
  });

  // Capture ?promo=CODE from marketing links and auto-apply once cart has items
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('promo')?.trim().toUpperCase();
    if (code) {
      try {
        window.sessionStorage.setItem('sb_pending_promo', code);
      } catch {
        // ignore storage errors
      }
      toast.success(`Code promo ${code} prêt — il sera appliqué à votre panier.`);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentCart = cartQuery.data;
    if (!currentCart || currentCart.itemCount <= 0) return;
    let pending: string | null = null;
    try {
      pending = window.sessionStorage.getItem('sb_pending_promo');
    } catch {
      return;
    }
    if (!pending) return;
    if (
      currentCart.promo &&
      !currentCart.promo.isAutoApplied &&
      currentCart.promo.code === pending
    ) {
      try {
        window.sessionStorage.removeItem('sb_pending_promo');
      } catch {
        // ignore
      }
      return;
    }
    try {
      window.sessionStorage.removeItem('sb_pending_promo');
    } catch {
      // ignore
    }
    apiClient
      .post<Cart>('/api/cart/promo', { code: pending })
      .then((updated) => {
        syncCartState(updated);
        toast.success(`Code promo ${pending} appliqué !`);
      })
      .catch(() => {
        // Silently ignore if cart does not yet meet offer conditions
      });
  }, [cartQuery.data, syncCartState]);

  const favoriteIds = useMemo(() => {
    if (user) {
      return (favoritesQuery.data ?? []).map((p) => p.id);
    }
    return guestFavIds;
  }, [user, favoritesQuery.data, guestFavIds]);

  const isFavorite = useCallback(
    (productId: string) => favoriteIds.includes(productId),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    async (productId: string, productName?: string) => {
      const currentlyFav = favoriteIds.includes(productId);
      if (!user) {
        const next = currentlyFav
          ? guestFavIds.filter((id) => id !== productId)
          : [...guestFavIds, productId];
        writeGuestFavoriteIds(next);
        setGuestFavIds(next);
        toast.success(
          currentlyFav
            ? `${productName ? productName + ' retiré' : 'Retiré'} des favoris`
            : `${productName ? productName + ' ajouté' : 'Ajouté'} aux favoris`,
        );
        return;
      }
      try {
        if (currentlyFav) {
          await apiClient.delete(`/api/favorites/${productId}`);
          toast.success(`${productName ? productName + ' retiré' : 'Retiré'} des favoris`);
        } else {
          await apiClient.post(`/api/favorites/${productId}`);
          toast.success(`${productName ? productName + ' ajouté' : 'Ajouté'} aux favoris`);
        }
        await queryClient.invalidateQueries({ queryKey: ['favorites', user.id] });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Erreur sur les favoris');
      }
    },
    [favoriteIds, guestFavIds, user, queryClient],
  );

  const value: StoreContextValue = {
    user,
    isAuthLoading: userQuery.isLoading,
    refetchUser,
    logout,
    cart: cartQuery.data ?? null,
    isCartLoading: !userQuery.isFetched || cartQuery.isLoading,
    isCartDrawerOpen,
    openCartDrawer,
    closeCartDrawer,
    addToCart: async (productId, quantity = 1, options) => {
      await addMutation.mutateAsync({
        productId,
        quantity,
        variantId: options?.variantId,
      });
      if (options?.openDrawer !== false) {
        setIsCartDrawerOpen(true);
      }
    },
    updateCartItem: async (productId, quantity) => {
      await updateMutation.mutateAsync({ productId, quantity });
    },
    removeCartItem: async (productId) => {
      await removeMutation.mutateAsync(productId);
    },
    clearCart: async () => {
      await clearMutation.mutateAsync();
    },
    applyPromo: async (code) => {
      await applyPromoMutation.mutateAsync(code);
    },
    removePromo: async () => {
      await removePromoMutation.mutateAsync();
    },
    favoriteIds,
    favorites: favoritesQuery.data ?? [],
    isFavorite,
    toggleFavorite,
    settings: settingsQuery.data ?? initialSettings,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
