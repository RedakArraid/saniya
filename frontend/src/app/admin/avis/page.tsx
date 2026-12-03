'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { Review } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';
import { StarRating } from '@/components/ui/StarRating';

export default function AdminAvisPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'true' | 'false'>('all');

  const reviewsQuery = useQuery({
    queryKey: ['admin-reviews', filter],
    queryFn: () => {
      const qs = filter === 'all' ? '' : `?approved=${filter}`;
      return apiClient.get<Review[]>(`/api/admin/reviews${qs}`);
    },
  });

  const handleToggle = async (
    id: string,
    payload: { isApproved?: boolean; isFeatured?: boolean },
  ) => {
    try {
      await apiClient.patch(`/api/admin/reviews/${id}`, payload);
      await queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Avis mis à jour.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer cet avis ?')) return;
    try {
      await apiClient.delete(`/api/admin/reviews/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Avis supprimé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const reviews = reviewsQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">Avis clients</h1>
            <p className="text-sm text-brown/75">
              Modérez les avis et mettez en avant les témoignages de l’accueil.
            </p>
          </div>
          <div className="flex gap-2">
            {[
              { key: 'all' as const, label: 'Tous' },
              { key: 'true' as const, label: 'Approuvés' },
              { key: 'false' as const, label: 'En attente' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium ${
                  filter === tab.key
                    ? 'bg-green text-white'
                    : 'border border-border bg-offwhite text-brown'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
            >
              <div className="max-w-2xl space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-brown">{rev.authorName}</span>
                  <StarRating rating={rev.rating} />
                  <span className="text-xs text-cocoa">
                    {rev.product?.name || rev.productName} · {formatDate(rev.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-brown/90">{rev.comment}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggle(rev.id, { isApproved: !rev.isApproved })}
                  className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-medium ${
                    rev.isApproved
                      ? 'bg-green-pale text-green-dark'
                      : 'bg-yellow-range text-brown'
                  }`}
                >
                  {rev.isApproved ? <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> : <X className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  <span>{rev.isApproved ? 'Approuvé' : 'En attente'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggle(rev.id, { isFeatured: !rev.isFeatured })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
                    rev.isFeatured
                      ? 'border-green bg-green text-white'
                      : 'border-border bg-offwhite text-brown hover:bg-beige'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{rev.isFeatured ? 'Mis en avant' : 'Mettre en avant'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(rev.id)}
                  className="rounded-full p-2 text-red-700 hover:bg-pink-range"
                  title="Supprimer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
