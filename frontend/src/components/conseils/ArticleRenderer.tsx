import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Droplet,
  Leaf,
  Lightbulb,
  RefreshCw,
  Shield,
  ShoppingCart,
  Waves,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { ArticleContentBlocks, ArticleDetail } from '@/lib/types';
import { SectionTitle } from '@/components/ui/SectionTitle';

function BenefitIcon({ icon }: { icon: string }) {
  const cls = 'h-7 w-7 text-green-dark';
  switch (icon) {
    case 'droplet':
      return <Droplet className={cls} strokeWidth={1.5} />;
    case 'shield':
      return <Shield className={cls} strokeWidth={1.5} />;
    case 'leaf':
      return <Leaf className={cls} strokeWidth={1.5} />;
    case 'refresh':
      return <RefreshCw className={cls} strokeWidth={1.5} />;
    case 'waves':
      return <Waves className={cls} strokeWidth={1.5} />;
    default:
      return <Leaf className={cls} strokeWidth={1.5} />;
  }
}

export function ArticleRenderer({ article }: { article: ArticleDetail }) {
  if (typeof article.content === 'string') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="prose prose-stone max-w-none rounded-2xl border border-border/80 bg-offwhite p-6 sm:p-10">
          <ReactMarkdown>{article.content}</ReactMarkdown>
        </div>
      </div>
    );
  }

  const blocks: ArticleContentBlocks = article.content ?? {};

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Intro block */}
      {blocks.intro && (
        <section className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <img
              src={blocks.intro.image || article.coverImage}
              alt={blocks.intro.title || article.title}
              className="aspect-[16/10] w-full rounded-2xl object-cover shadow-sm"
            />
          </div>
          <div className="md:col-span-7">
            <h2 className="font-serif text-2xl font-semibold text-brown sm:text-3xl">
              {blocks.intro.title}
            </h2>
            <div className="my-3 h-0.5 w-14 rounded-full bg-green" />
            <p className="text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
              {blocks.intro.text}
            </p>
          </div>
        </section>
      )}

      {/* Benefits green-pale box */}
      {blocks.benefits && blocks.benefits.length > 0 && (
        <section className="rounded-2xl border border-sage/50 bg-green-pale px-6 py-8 shadow-sm sm:px-8">
          <SectionTitle className="mb-7">
            {blocks.benefitsTitle || 'Les principaux bienfaits'}
          </SectionTitle>

          <div
            className={`grid gap-6 sm:grid-cols-2 ${
              blocks.benefits.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
            } lg:divide-x lg:divide-sage/50`}
          >
            {blocks.benefits.map((b, idx) => (
              <div key={idx} className="flex flex-col items-center text-center lg:px-4">
                <BenefitIcon icon={b.icon} />
                <h3 className="mt-3 font-serif text-base font-semibold leading-snug text-brown">
                  {b.title}
                </h3>
                <p className="mt-1.5 text-xs font-normal leading-relaxed text-cocoa">{b.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Steps + Skin types */}
      {(blocks.steps?.length || blocks.skinTypes?.length) && (
        <section className="grid gap-6 lg:grid-cols-2">
          {blocks.steps && blocks.steps.length > 0 && (
            <div className="rounded-2xl border border-border/80 bg-beige/55 p-6">
              <h3 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
                {blocks.stepsTitle || "Comment l'utiliser ?"}
              </h3>
              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
                <ol className="flex-1 space-y-3.5">
                  {blocks.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-brown">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
                {blocks.stepsImage && (
                  <img
                    src={blocks.stepsImage}
                    alt={`Illustration d'application : ${article.title}`}
                    className="h-32 w-full shrink-0 rounded-xl object-cover shadow-sm sm:w-36"
                  />
                )}
              </div>
            </div>
          )}

          {blocks.skinTypes && blocks.skinTypes.length > 0 && (
            <div className="rounded-2xl border border-border/80 bg-beige/55 p-6">
              <h3 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
                {blocks.skinTypesTitle || 'Pour quels types de peau ?'}
              </h3>
              <ul className="mt-4 space-y-3.5">
                {blocks.skinTypes.map((st, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-brown">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green" strokeWidth={1.5} />
                    <span>
                      <strong className="font-semibold text-brown">{st.label}</strong> : {st.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Tip banner */}
      {blocks.tip && (
        <section className="flex flex-col items-start gap-4 rounded-2xl border border-sage/50 bg-green-pale px-6 py-5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 items-center gap-2.5 sm:border-r sm:border-sage/50 sm:pr-5">
            <Lightbulb className="h-6 w-6 text-green-dark" strokeWidth={1.5} />
            <span className="font-serif text-lg font-semibold text-brown">Astuce beauté</span>
          </div>
          <p className="text-sm font-normal leading-relaxed text-brown/90">{blocks.tip}</p>
        </section>
      )}

      {/* Summary + CTA */}
      {(blocks.summary || blocks.ctaLabel) && (
        <section className="py-2 text-center">
          <SectionTitle className="mb-4">En résumé</SectionTitle>
          {blocks.summary && (
            <p className="mx-auto max-w-2xl text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
              {blocks.summary}
            </p>
          )}
          {blocks.ctaLabel && (
            <div className="mt-6">
              <Link
                href={blocks.ctaHref || '/boutique'}
                className="inline-flex items-center gap-2.5 rounded-lg bg-green px-8 py-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark sm:text-base"
              >
                <ShoppingCart className="h-4 w-4" strokeWidth={1.5} />
                <span>{blocks.ctaLabel}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
