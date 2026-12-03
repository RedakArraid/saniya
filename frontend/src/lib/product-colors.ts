const PRODUCT_ACCENTS: Record<string, string> = {
  'chantilly-karite-vanille-sugar': '#F6DEC2',
  'chantilly-karite-coco-fraise': '#F4BFC5',
  'chantilly-karite-florale': '#E4C9EE',
  'chantilly-de-mangue': '#F8D17D',
  'chantilly-de-cacao': '#A66336',
  'chantilly-de-karite-exotique': '#DCE19D',
  'chantilly-de-karite-pur': '#754022',
  'chantilly-de-mangue-pur': '#754022',
  'chantilly-de-cacao-pur': '#754022',
};

/**
 * Returns the subtle secondary accent hex color for a product reference.
 */
export function getProductAccent(slug: string, rangeSlug?: string): string {
  if (PRODUCT_ACCENTS[slug]) {
    return PRODUCT_ACCENTS[slug];
  }
  if (rangeSlug === 'pure') {
    return '#754022';
  }
  return '#BC916A';
}
