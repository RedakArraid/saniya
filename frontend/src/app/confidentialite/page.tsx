import React from 'react';
import { StaticCmsPage } from '@/components/layout/StaticCmsPage';

export default function ConfidentialitePage() {
  return (
    <StaticCmsPage
      slug="confidentialite"
      fallbackTitle="Politique de confidentialité"
      fallbackContent="Saniya Beauty protège vos données personnelles conformément au RGPD."
    />
  );
}
