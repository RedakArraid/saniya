import React from 'react';

export function PageHero({
  title,
  subtitle,
  badge,
  imageSrc = '/images/karite-bowl-banner.png',
  align = 'center',
  centered,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  imageSrc?: string;
  align?: 'center' | 'left';
  centered?: boolean;
}) {
  const isCentered = centered ?? align === 'center';

  return (
    <section className="relative overflow-hidden border-b border-border bg-beige/45">
      {isCentered ? (
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
          <div className="relative z-10 mx-auto max-w-xl text-center">
            {badge && (
              <span className="mb-3 inline-block rounded-full border border-sage/50 bg-green-pale px-3.5 py-1 text-xs font-medium text-green-dark">
                {badge}
              </span>
            )}
            <h1 className="font-serif text-3xl font-semibold leading-tight text-brown sm:text-4xl lg:text-[42px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mx-auto mt-2.5 max-w-xl text-sm font-normal leading-relaxed text-cocoa sm:text-base">
                {subtitle}
              </p>
            )}
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-4 hidden items-center md:flex lg:right-6"
          >
            <div className="relative h-32 w-44 overflow-hidden rounded-2xl border border-border/80 opacity-30 shadow-sm lg:h-36 lg:w-48 lg:opacity-90">
              <img
                src={imageSrc}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 md:grid-cols-12 md:py-10">
          <div className="text-left md:col-span-8">
            {badge && (
              <span className="mb-3 inline-block rounded-full border border-sage/50 bg-green-pale px-3.5 py-1 text-xs font-medium text-green-dark">
                {badge}
              </span>
            )}
            <h1 className="font-serif text-3xl font-semibold leading-tight text-brown sm:text-4xl lg:text-[42px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2.5 max-w-2xl text-sm font-normal leading-relaxed text-cocoa sm:text-base">
                {subtitle}
              </p>
            )}
          </div>

          <div className="hidden justify-end md:col-span-4 md:flex">
            <div className="relative h-36 w-56 overflow-hidden rounded-2xl border border-border/80 shadow-sm lg:h-40 lg:w-64">
              <img
                src={imageSrc}
                alt="Beurre de karité naturel de Côte d'Ivoire"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
