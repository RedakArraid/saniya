'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { StaticPage } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminPagesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<StaticPage | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const pagesQuery = useQuery({
    queryKey: ['admin-pages'],
    queryFn: () => apiClient.get<StaticPage[]>('/api/admin/pages'),
  });

  const openEdit = (p: StaticPage) => {
    setEditing(p);
    setTitle(p.title);
    setContent(p.content);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiClient.put(`/api/admin/pages/${encodeURIComponent(editing.slug)}`, {
        title: title.trim(),
        content,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-pages'] });
      toast.success('Page mise à jour.');
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const pages = pagesQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-brown">Pages légales & aide</h1>
          <p className="text-sm text-brown/75">
            Modifiez le contenu Markdown des pages informatives du pied de page.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {pages.map((p) => (
            <div
              key={p.slug}
              className="flex items-center justify-between rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
            >
              <div>
                <h2 className="font-serif text-lg font-semibold text-brown">{p.title}</h2>
                <p className="text-xs text-cocoa">
                  /{p.slug} · Mis à jour le {formatDate(p.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openEdit(p)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown hover:bg-beige"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                Modifier
              </button>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Modifier /${editing.slug}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-xl font-semibold text-brown">
                Modifier /{editing.slug}
              </h2>
              <button
                type="button"
                aria-label="Fermer l'éditeur de page"
                onClick={() => setEditing(null)}
                className="rounded-full p-1 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-brown">Titre *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brown">
                  Contenu (Markdown) *
                </label>
                <textarea
                  rows={12}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border p-3 font-mono text-xs text-brown"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-brown"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark"
                >
                  {saving ? '...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
