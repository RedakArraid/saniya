import React from 'react';
import { StaticCmsPage } from '@/components/layout/StaticCmsPage';

export default function LivraisonRetoursPage() {
  return (
    <StaticCmsPage
      slug="livraison-retours"
      fallbackTitle="Livraison et retours"
      fallbackContent="Toutes les commandes sont préparées sous 24h ouvrées. Livraison offerte dès 59 € d'achat en France métropolitaine."
    />
  );
}
