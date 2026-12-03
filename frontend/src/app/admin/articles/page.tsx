'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { ArticleCategory, ArticleDetail } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

const DEFAULT_BLOCKS = JSON.stringify(
  {
    intro: { title: 'Pourquoi ce soin ?', text: '', image: '/images/skin-application.png' },
    benefitsTitle: 'Les principaux bienfaits',
    benefits: [{ icon: 'droplet', title: 'Hydrate', text: 'Nourrit intensément.' }],
    stepsTitle: "Comment l'utiliser ?",
    steps: ['Prélevez une noisette.', 'Massez délicatement.'],
    stepsImage: '/images/whipped-cream-texture.png',
    skinTypesTitle: 'Pour quels types de peau ?',
    skinTypes: [{ label: 'Peau sèche', text: 'nourrit en profondeur.' }],
    tip: 'Appliquez après la douche sur peau légèrement humide.',
    summary: 'Un soin naturel au karité de Côte d’Ivoire.',
    ctaLabel: 'Découvrir la boutique',
    ctaHref: '/boutique',
  },
  null,
  2,
);

export default function AdminArticlesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ArticleDetail | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [categorySlug, setCategorySlug] = useState('soins-de-la-peau');
  const [heroImage, setHeroImage] = useState('/images/karite-bowl-banner.png');
  const [coverImage, setCoverImage] = useState('/images/skin-application.png');
  const [excerpt, setExcerpt] = useState('');
  const [contentJson, setContentJson] = useState(DEFAULT_BLOCKS);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const articlesQuery = useQuery({
    queryKey: ['admin-articles'],
    queryFn: () => apiClient.get<ArticleDetail[]>('/api/admin/articles'),
  });

  const categoriesQuery = useQuery({
    queryKey: ['article-categories'],
    queryFn: () => apiClient.get<ArticleCategory[]>('/api/article-categories'),
  });

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setCategorySlug(categoriesQuery.data?.[0]?.slug || 'soins-de-la-peau');
    setHeroImage('/images/karite-bowl-banner.png');
    setCoverImage('/images/skin-application.png');
    setExcerpt('');
    setContentJson(DEFAULT_BLOCKS);
    setIsPublished(true);
    setModalOpen(true);
  };

  const openEdit = (a: ArticleDetail) => {
    setEditing(a);
    setTitle(a.title);
    setSlug(a.slug);
    setSubtitle(a.subtitle);
    setCategorySlug(a.category?.slug || 'soins-de-la-peau');
    setHeroImage(a.heroImage);
    setCoverImage(a.coverImage);
    setExcerpt(a.excerpt);
    setContentJson(
      typeof a.content === 'string' ? a.content : JSON.stringify(a.content, null, 2),
    );
    setIsPublished(a.isPublished !== false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedContent: unknown = contentJson;
    try {
      parsedContent = JSON.parse(contentJson);
    } catch {
      // keep as string if markdown
    }

    const catObj = (categoriesQuery.data ?? []).find((c) => c.slug === categorySlug);
    if (!catObj?.id) {
      toast.error('Catégorie introuvable.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug:
          slug.trim() ||
          title
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, ''),
        subtitle: subtitle.trim(),
        categoryId: catObj.id,
        heroImage: heroImage.trim(),
        coverImage: coverImage.trim(),
        excerpt: excerpt.trim(),
        content: parsedContent,
        isPublished,
      };

      if (editing) {
        await apiClient.patch(`/api/admin/articles/${editing.id}`, payload);
        toast.success('Article mis à jour.');
      } else {
        await apiClient.post('/api/admin/articles', payload);
        toast.success('Article créé.');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer cet article ?')) return;
    try {
      await apiClient.delete(`/api/admin/articles/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      toast.success('Article supprimé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const articles = articlesQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">
              Articles & Conseils
            </h1>
            <p className="text-sm text-brown/75">Gérez le journal beauté de Saniya Beauty.</p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Nouvel article</span>
          </button>
        </div>

        <div className="space-y-3">
          {articles.map((art) => (
            <div
              key={art.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <img
                  src={art.coverImage}
                  alt={art.title}
                  className="h-14 w-20 rounded-xl object-cover"
                />
                <div>
                  <span className="rounded-full border border-sage/50 bg-green-pale px-2.5 py-0.5 text-[11px] font-medium text-green-dark">
                    {art.category?.name}
                  </span>
                  <h2 className="mt-1 font-serif text-lg font-semibold text-brown">
                    {art.title}
                  </h2>
                  <p className="text-xs text-cocoa">
                    Publié le {formatDate(art.publishedAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(art)}
                  className="rounded-lg border border-border p-2 text-brown hover:bg-beige"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(art.id)}
                  className="rounded-lg border border-border p-2 text-red-700 hover:bg-pink-range"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Modifier l’article' : 'Nouvel article'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="font-serif text-2xl font-semibold text-brown">
                {editing ? 'Modifier l’article' : 'Nouvel article'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre article"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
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
                  <label className="block text-xs font-semibold text-brown">Slug</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Catégorie *</label>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  >
                    {(categoriesQuery.data ?? []).map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Sous-titre *</label>
                  <input
                    type="text"
                    required
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Image Hero</label>
                  <input
                    type="text"
                    value={heroImage}
                    onChange={(e) => setHeroImage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Image de couverture
                  </label>
                  <input
                    type="text"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-brown">Extrait *</label>
                <textarea
                  rows={2}
                  required
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-brown">
                  Contenu (blocs JSON structurés ou Markdown)
                </label>
                <textarea
                  rows={10}
                  value={contentJson}
                  onChange={(e) => setContentJson(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-cream/30 p-3 font-mono text-xs text-brown"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-brown">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-green"
                />
                <span>Article publié</span>
              </label>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-brown"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
