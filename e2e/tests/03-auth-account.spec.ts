import { test, expect } from '@playwright/test';
import { waitForEmail } from './helpers/mailpit';
import { byPlaceholderVisible, dismissCookieBanner, uniqueEmail } from './helpers/ui';

test.describe('Authentification, favoris, fusion panier & mot de passe (Scénarios 5, 6)', () => {
  test('Scénario 5 : Inscription -> favori -> déconnexion -> panier invité -> reconnexion (fusion)', async ({
    page,
  }) => {
    const email = uniqueEmail('user-s5');
    const password = 'TestSaniya2026!';

    // 1. Inscription
    await page.goto('/compte/inscription');
    await dismissCookieBanner(page);

    await byPlaceholderVisible(page, 'Marie').fill('Salimata');
    await byPlaceholderVisible(page, 'Kouadio').fill('Touré');
    await byPlaceholderVisible(page, 'votre@email.com').fill(email);
    await byPlaceholderVisible(page, '06 00 00 00 00').fill('0611223344');
    const pwInputs = page.locator('form:visible input[type="password"]');
    await pwInputs.nth(0).fill(password);
    await pwInputs.nth(1).fill(password);

    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/compte$/);
    await expect(page.getByRole('heading', { name: /Bonjour Salimata/i })).toBeVisible();

    // 2. Ajout d'un favori depuis la boutique
    await page.goto('/boutique');
    const favProductName = 'Chantilly Karité Vanille Sugar';
    const favCard = page.locator('article:visible', { hasText: favProductName }).first();
    await expect(favCard).toBeVisible();

    const favPromise = page.waitForResponse(
      (res) => res.url().includes('/api/favorites') && res.request().method() === 'POST',
    );
    await favCard.getByRole('button', { name: /Ajouter .* aux favoris/i }).click();
    expect((await favPromise).ok()).toBeTruthy();
    await expect(favCard.getByRole('button', { name: /Retirer .* des favoris/i })).toBeVisible();

    // 3. Déconnexion
    await page.goto('/compte');
    await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
    const logoutPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/logout') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    expect((await logoutPromise).ok()).toBeTruthy();
    await expect(page).toHaveURL(/(\/$|\/compte\/connexion)/);
    await expect(page.getByRole('link', { name: /Se connecter à mon compte/i }).first()).toBeVisible();

    // 4. Ajout d'un produit au panier en tant qu'invité
    await page.goto('/boutique');
    const cartProductName = 'Chantilly de Karité Pur';
    const cartCard = page.locator('article:visible', { hasText: cartProductName }).first();
    await expect(cartCard).toBeVisible();

    const cartAddPromise = page.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST',
    );
    await cartCard.getByRole('button', { name: /Ajouter .* au panier/i }).click();
    expect((await cartAddPromise).ok()).toBeTruthy();

    // 5. Reconnexion
    await page.goto('/compte/connexion');
    await byPlaceholderVisible(page, 'votre@email.com').fill(email);
    await byPlaceholderVisible(page, 'Votre mot de passe').fill(password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/compte$/);

    // 6. Vérifier que le favori est conservé ET que le panier invité a été fusionné
    await page.goto('/compte/favoris');
    await expect(page.locator('article:visible', { hasText: favProductName })).toBeVisible();

    await page.goto('/panier');
    await expect(page.getByRole('link', { name: cartProductName, exact: true }).first()).toBeVisible();
  });

  test('Scénario 6 : Mot de passe oublié -> Mailpit -> réinitialisation -> connexion', async ({
    page,
  }) => {
    const email = uniqueEmail('reset-s6');
    const initialPassword = 'InitPassword2026!';
    const newPassword = 'NewPassword2026!';

    // Créer un utilisateur dédié puis se déconnecter
    await page.goto('/compte/inscription');
    await dismissCookieBanner(page);
    await byPlaceholderVisible(page, 'Marie').fill('Nadia');
    await byPlaceholderVisible(page, 'Kouadio').fill('Koné');
    await byPlaceholderVisible(page, 'votre@email.com').fill(email);
    const pwInputs = page.locator('form:visible input[type="password"]');
    await pwInputs.nth(0).fill(initialPassword);
    await pwInputs.nth(1).fill(initialPassword);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/compte$/);

    const logoutPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/logout') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    expect((await logoutPromise).ok()).toBeTruthy();
    await expect(page).toHaveURL(/(\/$|\/compte\/connexion)/);

    // Demander la réinitialisation sur /mot-de-passe-oublie
    await page.goto('/mot-de-passe-oublie');
    await byPlaceholderVisible(page, 'votre@email.com').fill(email);
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByRole('heading', { name: 'E-mail envoyé !' })).toBeVisible();

    // Récupérer le lien / token dans Mailpit
    const resetEmail = await waitForEmail({
      to: email,
      subjectIncludes: 'Réinitialisation',
    });
    const rawBody = resetEmail.HTML || resetEmail.Text;
    const body = rawBody.replace(/&#x3D;/g, '=').replace(/&amp;/g, '&');
    const tokenMatch = body.match(/reinitialiser-mot-de-passe\?token=([a-zA-Z0-9_%-]+)/);
    expect(tokenMatch).not.toBeNull();
    const token = decodeURIComponent(tokenMatch![1]);

    // Réinitialiser sur /reinitialiser-mot-de-passe
    await page.goto(`/reinitialiser-mot-de-passe?token=${encodeURIComponent(token)}`);
    const resetPwInputs = page.locator('form:visible input[type="password"]');
    await resetPwInputs.nth(0).fill(newPassword);
    await resetPwInputs.nth(1).fill(newPassword);
    await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click();

    await expect(page).toHaveURL(/\/compte\/connexion/);

    // Se connecter avec le nouveau mot de passe
    await byPlaceholderVisible(page, 'votre@email.com').fill(email);
    await byPlaceholderVisible(page, 'Votre mot de passe').fill(newPassword);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/compte$/);
    await expect(page.getByRole('heading', { name: /Bonjour Nadia/i })).toBeVisible();
  });
});
