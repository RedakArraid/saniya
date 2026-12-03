import { test, expect } from '@playwright/test';
import { dismissCookieBanner } from './helpers/ui';

test.describe('Boutique & filtres (Scénario 4)', () => {
  test('Scénario 4 : Filtres Cheveux + Réparation -> 2 produits puis tri prix croissant', async ({
    page,
  }) => {
    await page.goto('/boutique');
    await dismissCookieBanner(page);

    // Cocher Gamme Cheveux
    await page.getByRole('checkbox', { name: /Gamme Cheveux/ }).check();

    // Cocher Besoin Réparation
    await page.getByRole('checkbox', { name: /Réparation/ }).check();

    // Vérifier que 2 produits sont affichés
    const cards = page.locator('article:visible');
    await expect(cards).toHaveCount(2);
    await expect(page.locator('p:visible', { hasText: '2 produits' })).toBeVisible();

    await expect(page.getByRole('link', { name: 'Chantilly de Mangue', exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Chantilly de Karité Exotique', exact: true }).first(),
    ).toBeVisible();

    // Tri prix croissant
    await page.locator('#catalog-sort:visible').selectOption('price_asc');

    // Vérifier l'ordre (16,90 € avant 18,90 €)
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('Chantilly de Karité Exotique');
    await expect(cards.nth(0)).toContainText('16,90 €');
    await expect(cards.nth(1)).toContainText('Chantilly de Mangue');
    await expect(cards.nth(1)).toContainText('18,90 €');
  });
});
