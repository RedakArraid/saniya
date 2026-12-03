'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import type { FaqItem } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminFaqPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FaqItem | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('Livraison');
  const [position, setPosition] = useState('1');
  const [showOnContact, setShowOnContact] = useState(false);
  const [saving, setSaving] = useState(false);

  const faqQuery = useQuery({
    queryKey: ['admin-faq'],
    queryFn: () => apiClient.get<FaqItem[]>('/api/admin/faq'),
  });

  const openCreate = () => {
    setEditing(null);
    setQuestion('');
    setAnswer('');
    setCategory('Livraison');
    setPosition(String((faqQuery.data?.length ?? 0) + 1));
    setShowOnContact(false);
    setModalOpen(true);
  };

  const openEdit = (item: FaqItem) => {
    setEditing(item);
    setQuestion(item.question);
    setAnswer(item.answer);
    setCategory(item.category);
    setPosition(String(item.position));
    setShowOnContact(item.showOnContact);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        question: question.trim(),
        answer: answer.trim(),
        category: category.trim(),
        position: parseInt(position, 10) || 0,
        showOnContact,
      };
      if (editing) {
        await apiClient.patch(`/api/admin/faq/${editing.id}`, payload);
        toast.success('Question mise à jour.');
      } else {
        await apiClient.post('/api/admin/faq', payload);
        toast.success('Question ajoutée.');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-faq'] });
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer cette question ?')) return;
    try {
      await apiClient.delete(`/api/admin/faq/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-faq'] });
      toast.success('Question supprimée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const items = faqQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">FAQ</h1>
            <p className="text-sm text-brown/75">Gérez les questions fréquentes du site.</p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Ajouter une question</span>
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
            >
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-beige px-2.5 py-0.5 text-[11px] font-medium text-brown">
                    {item.category}
                  </span>
                  {item.showOnContact && (
                    <span className="rounded-full border border-sage/50 bg-green-pale px-2.5 py-0.5 text-[11px] font-medium text-green-dark">
                      Page Contact
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-semibold text-brown">{item.question}</h2>
                <p className="mt-1 text-sm text-brown/90">{item.answer}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="rounded-lg border border-border p-2 text-brown hover:bg-beige"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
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
          aria-label={editing ? 'Modifier la question' : 'Nouvelle question'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-xl rounded-3xl border border-border bg-offwhite p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-xl font-semibold text-brown">
                {editing ? 'Modifier la question' : 'Nouvelle question'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre FAQ"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-brown">Question *</label>
                <input
                  type="text"
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brown">Réponse *</label>
                <textarea
                  rows={4}
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-brown">Catégorie *</label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Position</label>
                  <input
                    type="number"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-brown">
                <input
                  type="checkbox"
                  checked={showOnContact}
                  onChange={(e) => setShowOnContact(e.target.checked)}
                  className="h-4 w-4 accent-green"
                />
                <span>Afficher sur la page Contact</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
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
