import { test, expect } from '@playwright/test';
import { byPlaceholderVisible, dismissCookieBanner } from './helpers/ui';

test.describe('Compte démo Marie (Scénario 9)', () => {
  test('Scénario 9 : Connexion Marie -> /compte affiche ses 3 commandes et ses 3 favoris', async ({
    page,
  }) => {
    await page.goto('/compte/connexion');
    await dismissCookieBanner(page);

    await byPlaceholderVisible(page, 'votre@email.com').fill('marie.kouadio@email.com');
    await byPlaceholderVisible(page, 'Votre mot de passe').fill('Saniya2026!');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page).toHaveURL(/\/compte$/);
    await expect(page.getByRole('heading', { name: /Bonjour Marie/i })).toBeVisible();

    // Vérifier ses 3 commandes affichées
    await expect(page.getByText('SB2026-00458')).toBeVisible();
    await expect(page.getByText('SB2026-00397')).toBeVisible();
    await expect(page.getByText('SB2025-00263')).toBeVisible();

    // Vérifier ses 3 favoris affichés
    const favHeading = page.getByRole('heading', { name: /Mes favoris \(3\)/i });
    await expect(favHeading).toBeVisible();
    const favSection = page.locator('section:visible', { has: favHeading });
    await expect(favSection.locator('article')).toHaveCount(3);
  });
});
