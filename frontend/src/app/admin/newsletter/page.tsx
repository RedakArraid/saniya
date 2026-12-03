'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Mail } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { NewsletterSubscriber } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminNewsletterPage() {
  const subsQuery = useQuery({
    queryKey: ['admin-newsletter'],
    queryFn: () => apiClient.get<NewsletterSubscriber[]>('/api/admin/newsletter'),
  });

  const subs = subsQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">Newsletter</h1>
            <p className="text-sm text-brown/75">
              {subs.length} abonné{subs.length > 1 ? 's' : ''} inscrit{subs.length > 1 ? 's' : ''}.
            </p>
          </div>
          <a
            href="/api/admin/newsletter/export"
            download="saniya-newsletter.csv"
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>Exporter CSV</span>
          </a>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-5 py-3">E-mail</th>
                <th className="px-5 py-3">Date d’inscription</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {subs.map((sub) => (
                <tr key={sub.id}>
                  <td className="px-5 py-3 font-medium text-brown">
                    <span className="inline-flex items-center gap-2">
                      <Mail className="h-4 w-4 text-green" strokeWidth={1.5} />
                      {sub.email}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-cocoa">{formatDate(sub.createdAt, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
