'use client';

import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { CONTACT_SUBJECT_LABELS, formatDate } from '@/lib/format';
import type { ContactMessage, ContactStatus } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminMessagesPage() {
  const queryClient = useQueryClient();

  const messagesQuery = useQuery({
    queryKey: ['admin-messages'],
    queryFn: () => apiClient.get<ContactMessage[]>('/api/admin/messages'),
  });

  const handleStatus = async (id: string, status: ContactStatus) => {
    try {
      await apiClient.patch(`/api/admin/messages/${id}`, { status });
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
      toast.success('Statut du message mis à jour.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const messages = messagesQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-brown">Messages reçus</h1>
          <p className="text-sm text-brown/75">
            Consultez et traitez les demandes envoyées depuis le formulaire de contact.
          </p>
        </div>

        <div className="space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-brown/75">
              Aucun message pour le moment.
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-2xl border border-border bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <div>
                    <p className="font-semibold text-brown">
                      {msg.name}{' '}
                      <span className="font-normal text-brown/70">({msg.email})</span>
                    </p>
                    <p className="text-xs text-brown/65">
                      {CONTACT_SUBJECT_LABELS[msg.subject] || msg.subject} ·{' '}
                      {formatDate(msg.createdAt, true)}
                    </p>
                  </div>

                  <select
                    value={msg.status}
                    onChange={(e) => handleStatus(msg.id, e.target.value as ContactStatus)}
                    className="rounded-full border border-border bg-cream px-3.5 py-1 text-xs font-semibold text-brown"
                  >
                    <option value="NEW">Nouveau</option>
                    <option value="READ">Lu</option>
                    <option value="ARCHIVED">Archivé</option>
                  </select>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm text-[#3B2314]/90">
                  {msg.message}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminShell>
  );
}
