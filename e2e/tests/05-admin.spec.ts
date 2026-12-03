import { test, expect } from '@playwright/test';
import { waitForEmail } from './helpers/mailpit';
import { byPlaceholderVisible, dismissCookieBanner, fillShippingAddress, uniqueEmail } from './helpers/ui';

test.describe('Back-office Admin (Scénario 8)', () => {
  test('Scénario 8 : Admin modification prix produit + passage commande à SHIPPED + suivi + Mailpit', async ({
    browser,
    page,
  }) => {
    // Préalable : créer une commande confirmée en tant qu'invité dans un contexte séparé
    const guestContext = await browser.newContext();
    const guestPage = await guestContext.newPage();
    const clientEmail = uniqueEmail('client-s8');

    await guestPage.goto('/boutique');
    await dismissCookieBanner(guestPage);
    const addPromise = guestPage.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST',
    );
    await guestPage
      .locator('article:visible')
      .first()
      .getByRole('button', { name: /Ajouter .* au panier/i })
      .click();
    expect((await addPromise).ok()).toBeTruthy();

    await guestPage.goto('/commande');
    await fillShippingAddress(guestPage, {
      firstName: 'Yao',
      lastName: 'Fofana',
      email: clientEmail,
      phone: '0644556677',
      line1: '22 Boulevard Haussmann',
      postalCode: '75009',
      city: 'Paris',
      country: 'FR',
    });
    await byPlaceholderVisible(guestPage, 'Marie Kouadio').fill('Yao Fofana');
    await byPlaceholderVisible(guestPage, '4242 4242 4242 4242').fill('4242424242424242');
    await byPlaceholderVisible(guestPage, '12/28').fill('12/28');
    await byPlaceholderVisible(guestPage, '123').fill('123');
    await guestPage.getByRole('button', { name: /Payer /i }).click();

    await expect(guestPage).toHaveURL(/\/commande\/confirmation\/SB\d{4}-\d+/);
    const orderNumber = guestPage.url().match(/\/commande\/confirmation\/(SB\d{4}-\d+)/)![1];
    await guestContext.close();

    // 1. Connexion Admin
    await page.goto('/compte/connexion');
    await dismissCookieBanner(page);
    await byPlaceholderVisible(page, 'votre@email.com').fill('admin@saniyabeauty.com');
    await byPlaceholderVisible(page, 'Votre mot de passe').fill('AdminSaniya2026!');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page).toHaveURL(/\/admin$/);

    // 2. /admin/produits : modifier prix d'un produit, vérifier sur /boutique, puis restaurer
    await page.goto('/admin/produits');
    const targetProduct = 'Chantilly Karité Coco Fraise';
    const productRow = page.locator('tbody tr:visible', { hasText: targetProduct });
    await expect(productRow).toBeVisible();

    const originalPriceText = (await productRow.locator('td').nth(2).innerText()).trim();
    const originalPriceInput = originalPriceText.replace(/[^\d,]/g, '').replace(',', '.');

    await productRow.getByRole('button', { name: 'Modifier' }).click();
    const modal = page.locator('div.fixed:visible', { hasText: `Modifier : ${targetProduct}` });
    await expect(modal).toBeVisible();

    const priceInput = modal.locator('div', { hasText: /^Prix \(€\)/ }).locator('input');
    await priceInput.fill('24.90');
    const patchPromise = page.waitForResponse(
      (res) => res.url().includes('/api/admin/products/') && res.request().method() === 'PATCH',
    );
    await modal.getByRole('button', { name: 'Enregistrer' }).click();
    expect((await patchPromise).ok()).toBeTruthy();

    await expect(productRow).toContainText('24,90 €');

    // Vérifier répercussion sur /boutique
    await page.goto('/boutique');
    const shopCard = page.locator('article:visible', { hasText: targetProduct }).first();
    await expect(shopCard).toContainText('24,90 €');

    // Restaurer le prix initial
    await page.goto('/admin/produits');
    await expect(productRow).toBeVisible();
    await productRow.getByRole('button', { name: 'Modifier' }).click();
    await expect(modal).toBeVisible();
    await priceInput.fill(originalPriceInput);
    const restorePromise = page.waitForResponse(
      (res) => res.url().includes('/api/admin/products/') && res.request().method() === 'PATCH',
    );
    await modal.getByRole('button', { name: 'Enregistrer' }).click();
    expect((await restorePromise).ok()).toBeTruthy();
    await expect(productRow).toContainText(originalPriceText);

    // 3. /admin/commandes : passer la commande confirmée à SHIPPED avec numéro de suivi
    await page.goto('/admin/commandes');
    await byPlaceholderVisible(page, 'Rechercher n° ou e-mail...').fill(orderNumber);
    const orderRow = page.locator('tbody tr:visible', { hasText: orderNumber });
    await expect(orderRow).toBeVisible();

    await orderRow.getByRole('button', { name: 'Gérer' }).click();
    const orderModal = page.locator('div.fixed:visible', { hasText: `Commande ${orderNumber}` });
    await expect(orderModal).toBeVisible();

    const trackingNumber = 'COLI-E2E-2026FR';
    await orderModal.locator('select').selectOption('SHIPPED');
    await orderModal.locator('input[placeholder="Ex: COLI9104827FR"]').fill(trackingNumber);
    await orderModal
      .locator('input[placeholder="Ex: Colis expédié via Colissimo"]')
      .fill('Expédié lors du test E2E');

    const statusPromise = page.waitForResponse(
      (res) => res.url().includes(`/api/admin/orders/${orderNumber}/status`) && res.request().method() === 'PATCH',
    );
    await orderModal.getByRole('button', { name: 'Enregistrer' }).click();
    expect((await statusPromise).ok()).toBeTruthy();

    await orderModal.locator('button').first().click();
    await expect(orderRow).toContainText('En cours de livraison');

    // Vérifier côté client sur /suivi-commande
    await page.goto('/suivi-commande');
    await byPlaceholderVisible(page, 'Ex : SB2026-00458').fill(orderNumber);
    await byPlaceholderVisible(page, 'votre@email.com').fill(clientEmail);
    await page.getByRole('button', { name: 'Suivre ma commande' }).click();

    await expect(page.getByRole('heading', { name: `Commande n° ${orderNumber}` })).toBeVisible();
    await expect(page.getByText('En cours de livraison').first()).toBeVisible();
    await expect(page.getByText(trackingNumber)).toBeVisible();

    // Vérifier e-mail d'expédition dans Mailpit
    const shippedEmail = await waitForEmail({
      to: clientEmail,
      subjectIncludes: 'expédiée',
    });
    expect(shippedEmail.Subject).toContain(orderNumber);
    expect(shippedEmail.HTML || shippedEmail.Text).toContain(trackingNumber);
  });
});
