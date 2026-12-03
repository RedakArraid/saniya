'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  HelpCircle,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/components/providers/StoreContext';
import type { FaqItem } from '@/lib/types';
import { Accordion } from '@/components/ui/Accordion';

const contactSchema = z.object({
  name: z.string().min(2, 'Veuillez saisir votre nom'),
  email: z.string().email('Adresse e-mail invalide'),
  subject: z.enum(['ORDER', 'PRODUCT', 'DELIVERY', 'PARTNERSHIP', 'OTHER'], {
    errorMap: () => ({ message: 'Veuillez choisir un sujet' }),
  }),
  message: z.string().min(10, 'Votre message doit contenir au moins 10 caractères'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactClient({ faqs }: { faqs: FaqItem[] }) {
  const { settings } = useStore();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      subject: undefined,
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    try {
      await apiClient.post('/api/contact', values);
      toast.success('Votre message a bien été envoyé ! Notre équipe vous répondra rapidement.');
      setSent(true);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de l’envoi du message.');
    }
  };

  const socials = settings.socialLinks || {};

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Card */}
        <div className="rounded-2xl border border-border/80 bg-beige/55 p-6 shadow-sm sm:p-8 lg:col-span-7">
          <div className="flex items-center gap-3">
            <MessageSquare className="h-6 w-6 text-green" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-semibold text-brown">
              Envoyez-nous un message
            </h2>
          </div>

          {sent && (
            <div className="mt-4 rounded-xl border border-sage/50 bg-green-pale px-4 py-3 text-sm text-green-dark">
              Merci pour votre message ! Nous revenons vers vous sous 24 à 48h ouvrées.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-brown">
                Nom <span className="text-red-600">*</span>
              </label>
              <input
                id="contact-name"
                type="text"
                placeholder="Votre nom"
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-700">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-brown">
                E-mail <span className="text-red-600">*</span>
              </label>
              <input
                id="contact-email"
                type="email"
                placeholder="votre@email.com"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-sm font-medium text-brown">
                Sujet <span className="text-red-600">*</span>
              </label>
              <select
                id="contact-subject"
                aria-invalid={Boolean(errors.subject)}
                {...register('subject')}
                defaultValue=""
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              >
                <option value="" disabled>
                  Choisissez un sujet
                </option>
                <option value="ORDER">Suivi de commande</option>
                <option value="PRODUCT">Question sur un produit</option>
                <option value="DELIVERY">Livraison & retours</option>
                <option value="PARTNERSHIP">Partenariat</option>
                <option value="OTHER">Autre demande</option>
              </select>
              {errors.subject && (
                <p className="mt-1 text-xs text-red-700">{errors.subject.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-sm font-medium text-brown">
                Message <span className="text-red-600">*</span>
              </label>
              <textarea
                id="contact-message"
                rows={4}
                placeholder="Votre message..."
                aria-invalid={Boolean(errors.message)}
                {...register('message')}
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              />
              {errors.message && (
                <p className="mt-1 text-xs text-red-700">{errors.message.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark disabled:opacity-60"
            >
              <Send className="h-4 w-4" strokeWidth={1.5} />
              <span>{isSubmitting ? 'Envoi en cours...' : 'Envoyer le message'}</span>
            </button>
          </form>
        </div>

        {/* Contact Details Card */}
        <div className="rounded-2xl border border-border/80 bg-beige/55 p-6 shadow-sm sm:p-8 lg:col-span-5">
          <div className="flex items-center gap-3">
            <MapPin className="h-6 w-6 text-green" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-semibold text-brown">Nos coordonnées</h2>
          </div>

          <div className="mt-6 space-y-5 divide-y divide-border/70">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sage/50 bg-green-pale text-green-dark">
                <Mail className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-sm font-semibold text-brown">E-mail</p>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="text-sm text-cocoa hover:underline"
                >
                  {settings.contactEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4 pt-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sage/50 bg-green-pale text-green-dark">
                <Phone className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-sm font-semibold text-brown">Téléphone</p>
                <p className="text-sm text-brown/90">{settings.contactPhone}</p>
                <p className="text-xs text-cocoa">{settings.contactHours}</p>
              </div>
            </div>

            <div className="flex items-start gap-4 pt-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sage/50 bg-green-pale text-green-dark">
                <MapPin className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-sm font-semibold text-brown">Adresse</p>
                <p className="whitespace-pre-line text-sm text-brown/90">
                  {settings.contactAddress}
                </p>
              </div>
            </div>

            <div className="pt-5">
              <div className="flex items-center gap-2.5">
                <Share2 className="h-5 w-5 text-green" strokeWidth={1.5} />
                <h3 className="font-serif text-xl font-semibold text-brown">Suivez-nous</h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-cocoa">
                Restez informé(e) de nos nouveautés, conseils et offres exclusives !
              </p>
              <div className="mt-4 flex items-center gap-3">
                <a
                  href={socials.instagram || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-green text-white transition hover:bg-green-dark"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </a>
                <a
                  href={socials.tiktok || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="TikTok"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-green text-white transition hover:bg-green-dark"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
                  </svg>
                </a>
                <a
                  href={socials.facebook || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-green text-white transition hover:bg-green-dark"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
                <a
                  href={socials.youtube || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="YouTube"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-green text-white transition hover:bg-green-dark"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="5" width="20" height="14" rx="4" />
                    <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ Section */}
      {faqs.length > 0 && (
        <section className="pt-2">
          <div className="mb-6 flex items-center justify-center gap-4">
            <span className="hidden h-px max-w-[160px] flex-1 bg-border sm:block" />
            <h2 className="font-serif text-2xl font-semibold text-brown sm:text-3xl">
              Questions fréquentes
            </h2>
            <span className="hidden h-px max-w-[160px] flex-1 bg-border sm:block" />
          </div>
          <Accordion items={faqs} />
          <div className="mt-6 text-center">
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-offwhite px-6 py-2.5 text-sm font-medium text-brown shadow-sm transition hover:bg-beige"
            >
              <HelpCircle className="h-4 w-4" strokeWidth={1.5} />
              <span>Voir toutes les FAQ</span>
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
