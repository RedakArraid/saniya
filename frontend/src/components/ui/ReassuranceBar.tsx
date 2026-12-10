import React from 'react';
import { FlaskConical, Heart, Leaf, ShieldCheck, Truck } from 'lucide-react';
import { AfricaIcon } from './AfricaIcon';

export function ReassuranceBar({ variant = 5 }: { variant?: 4 | 5 }) {
  const items4 = [
    {
      icon: <Leaf className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Ingrédients naturels',
    },
    {
      icon: <AfricaIcon className="h-7 w-7 text-brown/85" />,
      label: 'Beurres purs & non raffinés',
    },
    {
      icon: <FlaskConical className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Sans ingrédients controversés',
    },
    {
      icon: <Heart className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Convient à tous (hommes et femmes)',
    },
  ];

  const items5 = [
    {
      icon: <Leaf className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Produits naturels et efficaces',
    },
    {
      icon: <AfricaIcon className="h-7 w-7 text-brown/85" />,
      label: 'Beurres purs & non raffinés',
    },
    {
      icon: <FlaskConical className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Sans ingrédients controversés',
    },
    {
      icon: <ShieldCheck className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Paiement sécurisé',
    },
    {
      icon: <Truck className="h-7 w-7 text-brown/85" strokeWidth={1.5} />,
      label: 'Livraison rapide (2 à 5 jours)',
    },
  ];

  const items = variant === 4 ? items4 : items5;

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div
        className={`grid gap-6 rounded-2xl bg-beige/65 px-6 py-6 border border-border/80 ${
          variant === 4
            ? 'grid-cols-2 md:grid-cols-4 md:divide-x md:divide-border'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-border'
        }`}
      >
        {items.map((item) => (
          <div
            key={item.label}
            className="flex flex-col items-center justify-center gap-2 text-center md:px-4"
          >
            {item.icon}
            <p className="text-xs font-medium leading-snug text-brown sm:text-[13px]">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
