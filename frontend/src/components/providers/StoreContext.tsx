'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import type { Cart, ProductCard, PublicSettings, User } from '@/lib/types';

const GUEST_FAVORITES_KEY = 'saniya_guest_favorites';

interface StoreContextValue {
  user: User | null;
  isAuthLoading: boolean;
  refetchUser: () => Promise<void>;
  logout: () => Promise<void>;
  cart: Cart | null;
  isCartLoading: boolean;
  addToCart: (productId: string, quantity?: number) => Promise<void>;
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

  useEffect(() => {
    setGuestFavIds(readGuestFavoriteIds());
  }, []);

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
      try {
        return await apiClient.get<Cart>('/api/cart');
      } catch {
        return null;
      }
    },
    staleTime: 10_000,
    retry: false,
  });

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
    queryClient.setQueryData(['auth-me'], null);
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['favorites'] });
    toast.success('Vous êtes déconnecté(e).');
  }, [queryClient]);

  const addMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      apiClient.post<Cart>('/api/cart/items', { productId, quantity }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Ajouté au panier');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible d’ajouter au panier');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      apiClient.patch<Cart>(`/api/cart/items/${productId}`, { quantity }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de modifier la quantité');
    },
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => apiClient.delete<Cart>(`/api/cart/items/${productId}`),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Produit retiré du panier');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de retirer le produit');
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => apiClient.delete<Cart>('/api/cart'),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Panier vidé');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Impossible de vider le panier');
    },
  });

  const applyPromoMutation = useMutation({
    mutationFn: (code: string) => apiClient.post<Cart>('/api/cart/promo', { code }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Code promo appliqué !');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Code promo invalide');
    },
  });

  const removePromoMutation = useMutation({
    mutationFn: () => apiClient.delete<Cart>('/api/cart/promo'),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Code promo retiré');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Erreur lors du retrait du code promo');
    },
  });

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
    isCartLoading: cartQuery.isLoading,
    addToCart: async (productId, quantity = 1) => {
      await addMutation.mutateAsync({ productId, quantity });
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
