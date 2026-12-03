import React from 'react';

export function SectionTitle({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`}>
      <span className="hidden h-px flex-1 max-w-[160px] bg-border sm:block" />
      <h2 className="text-center font-serif text-2xl font-semibold text-brown sm:text-3xl">
        {children}
      </h2>
      <span className="hidden h-px flex-1 max-w-[160px] bg-border sm:block" />
    </div>
  );
}
