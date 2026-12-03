import React from 'react';

export function PageHero({
  title,
  subtitle,
  badge,
  imageSrc = '/images/karite-bowl-banner.png',
  align = 'center',
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  imageSrc?: string;
  align?: 'center' | 'left';
}) {
  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-r from-[#F9EFE3] via-[#FBF6F0] to-[#F3E5D4]">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 md:grid-cols-12 md:py-10">
        <div
          className={
            align === 'center'
              ? 'md:col-span-8 md:col-start-2 text-center md:text-left lg:text-center'
              : 'md:col-span-7 text-left'
          }
        >
          {badge && (
            <span className="mb-3 inline-block rounded-full bg-green-range px-3.5 py-1 text-xs font-medium text-green-dark">
              {badge}
            </span>
          )}
          <h1 className="font-serif text-3xl font-semibold leading-tight text-brown sm:text-4xl lg:text-[42px]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#3B2314]/85 sm:text-base mx-auto md:mx-0 lg:mx-auto">
              {subtitle}
            </p>
          )}
        </div>

        <div className="hidden justify-end md:col-span-3 md:flex lg:col-span-4">
          <div className="relative h-36 w-56 overflow-hidden rounded-2xl border border-white/60 shadow-sm lg:h-40 lg:w-64">
            <img
              src={imageSrc}
              alt="Beurre de karité naturel de Côte d'Ivoire"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
