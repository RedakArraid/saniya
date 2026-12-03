import React from 'react';
import { StaticCmsPage } from '@/components/layout/StaticCmsPage';

export default function CgvPage() {
  return (
    <SiteShellFallback />
  );
}

function SiteShellFallback() {
  return (
    <StaticCmsPage
      slug="cgv"
      fallbackTitle="Conditions générales de vente"
      fallbackContent="Conditions générales de vente applicables aux commandes passées sur Saniya Beauty."
    />
  );
}
