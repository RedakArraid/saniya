import { test, expect } from '@playwright/test';
import { waitForEmail } from './helpers/mailpit';
import { byPlaceholderVisible, dismissCookieBanner, fillShippingAddress, uniqueEmail } from './helpers/ui';

test.describe('Tunnel de commande & paiements (Scénarios 1, 2, 3)', () => {
  test('Scénario 1 : Achat invité complet + code promo BIENVENUE10 + e-mail Mailpit', async ({
    page,
  }) => {
    const guestEmail = uniqueEmail('guest-s1');

    await page.goto('/');
    await dismissCookieBanner(page);

    // Ajouter un Best-Seller au panier depuis l'accueil
    const bestSellersSection = page.locator('section:visible', { hasText: 'Nos Best-Sellers' });
    await expect(bestSellersSection).toBeVisible();

    const firstCard = bestSellersSection.locator('article').first();
    const productName = (await firstCard.locator('a').nth(1).innerText()).trim();
    const addPromise = page.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST',
    );
    await firstCard.getByRole('button', { name: /Ajouter .* au panier/i }).click();
    const addRes = await addPromise;
    expect(addRes.ok()).toBeTruthy();

    // Aller sur /panier
    await page.goto('/panier');
    await expect(page.getByRole('heading', { name: 'Votre Panier' })).toBeVisible();
    await expect(page.getByRole('link', { name: productName, exact: true }).first()).toBeVisible();

    // Vérifier la barre de progression livraison offerte
    await expect(page.locator('main').getByText(/Livraison offerte dès 59,00 €/i)).toBeVisible();
    await expect(
      page.locator('main').getByText(/pour bénéficier de la livraison offerte !|Livraison offerte débloquée !/),
    ).toBeVisible();

    // Appliquer le code promo BIENVENUE10 -> vérifier remise -10 % affichée
    await byPlaceholderVisible(page, 'Code promo (ex: BIENVENUE10)').fill('BIENVENUE10');
    const promoPromise = page.waitForResponse(
      (res) => res.url().includes('/api/cart/promo') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Appliquer' }).click();
    const promoRes = await promoPromise;
    expect(promoRes.ok()).toBeTruthy();

    await expect(page.getByText('Code BIENVENUE10 appliqué')).toBeVisible();
    await expect(page.getByText('Remise (BIENVENUE10)')).toBeVisible();
    await expect(page.getByText(/^-\d+,\d{2} €$/).first()).toBeVisible();

    // Passer à la commande
    await page.getByRole('link', { name: /Passer à la commande/i }).click();
    await expect(page).toHaveURL(/\/commande$/);

    // Remplir l'adresse de livraison France
    await fillShippingAddress(page, {
      firstName: 'Amina',
      lastName: 'Diallo',
      email: guestEmail,
      phone: '0612345678',
      line1: '12 Rue des Lilas',
      postalCode: '75012',
      city: 'Paris',
      country: 'FR',
    });

    // Vérifier Livraison à domicile sélectionnée
    const homeRadio = page.locator('input[name="shippingMethod"][value="HOME"]:visible');
    await homeRadio.check();
    await expect(homeRadio).toBeChecked();

    // Remplir Carte bancaire mock 4242424242424242
    await byPlaceholderVisible(page, 'Marie Kouadio').fill('Amina Diallo');
    await byPlaceholderVisible(page, '4242 4242 4242 4242').fill('4242424242424242');
    await byPlaceholderVisible(page, '12/28').fill('12/28');
    await byPlaceholderVisible(page, '123').fill('123');

    await page.getByRole('button', { name: /Payer /i }).click();

    // Redirection vers /commande/confirmation/SB2026-...
    await expect(page).toHaveURL(/\/commande\/confirmation\/SB\d{4}-\d+/);
    await expect(page.getByRole('heading', { name: 'Commande confirmée !' })).toBeVisible();

    const urlMatch = page.url().match(/\/commande\/confirmation\/(SB\d{4}-\d+)/);
    expect(urlMatch).not.toBeNull();
    const orderNumber = urlMatch![1];
    await expect(page.getByText(orderNumber).first()).toBeVisible();

    // Vérifier l'e-mail de confirmation dans Mailpit
    const emailMsg = await waitForEmail({
      to: guestEmail,
      subjectIncludes: orderNumber,
    });
    expect(emailMsg.Subject).toContain(orderNumber);
    expect(emailMsg.HTML || emailMsg.Text).toContain(orderNumber);
  });

  test('Scénario 2 : Carte refusée 4000000000000002 puis réessai réussi avec 4242424242424242', async ({
    page,
  }) => {
    const guestEmail = uniqueEmail('guest-s2');

    await page.goto('/boutique');
    await dismissCookieBanner(page);

    const addPromise = page.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST',
    );
    await page.locator('article:visible').first().getByRole('button', { name: /Ajouter .* au panier/i }).click();
    expect((await addPromise).ok()).toBeTruthy();

    await page.goto('/commande');
    await fillShippingAddress(page, {
      firstName: 'Koffi',
      lastName: 'Mensah',
      email: guestEmail,
      phone: '0698765432',
      line1: '8 Avenue Victor Hugo',
      postalCode: '69002',
      city: 'Lyon',
      country: 'FR',
    });

    // Tentative avec carte refusée
    await byPlaceholderVisible(page, 'Marie Kouadio').fill('Koffi Mensah');
    await byPlaceholderVisible(page, '4242 4242 4242 4242').fill('4000000000000002');
    await byPlaceholderVisible(page, '12/28').fill('12/28');
    await byPlaceholderVisible(page, '123').fill('456');

    const failPayPromise = page.waitForResponse(
      (res) => res.url().includes('/api/payments/mock/confirm') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /Payer /i }).click();
    const failRes = await failPayPromise;
    expect(failRes.ok()).toBeTruthy();

    // Message d'erreur affiché et commande NON confirmée
    await expect(page.getByText(/Paiement refusé/i).first()).toBeVisible();
    await expect(page).toHaveURL(/\/commande$/);

    // Réessai réussi avec 4242424242424242
    await byPlaceholderVisible(page, '4242 4242 4242 4242').fill('4242424242424242');
    await page.getByRole('button', { name: /Payer /i }).click();

    await expect(page).toHaveURL(/\/commande\/confirmation\/SB\d{4}-\d+/);
    await expect(page.getByRole('heading', { name: 'Commande confirmée !' })).toBeVisible();
  });

  test('Scénario 3 : Paiement à la livraison (CASH_ON_DELIVERY) avec supplément +1,90 €', async ({
    page,
  }) => {
    const guestEmail = uniqueEmail('guest-s3');

    await page.goto('/boutique');
    await dismissCookieBanner(page);

    const addPromise = page.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST',
    );
    await page.locator('article:visible').first().getByRole('button', { name: /Ajouter .* au panier/i }).click();
    expect((await addPromise).ok()).toBeTruthy();

    await page.goto('/commande');
    await fillShippingAddress(page, {
      firstName: 'Fatou',
      lastName: 'Bamba',
      email: guestEmail,
      phone: '0655443322',
      line1: '4 Rue Pasteur',
      postalCode: '13001',
      city: 'Marseille',
      country: 'FR',
    });

    // Sélectionner Paiement à la livraison
    const quotePromise = page.waitForResponse(
      (res) => res.url().includes('/api/checkout/quote') && res.request().method() === 'POST',
    );
    await page.getByText('Paiement à la livraison', { exact: true }).click();
    const quoteRes = await quotePromise;
    expect(quoteRes.ok()).toBeTruthy();

    // Vérifier supplément 1,90 € dans le récapitulatif
    await expect(page.getByText('Frais paiement à la livraison')).toBeVisible();
    await expect(page.getByText('1,90 €').first()).toBeVisible();

    // Confirmer directement sans carte
    await page.getByRole('button', { name: /Confirmer \(/i }).click();

    await expect(page).toHaveURL(/\/commande\/confirmation\/SB\d{4}-\d+/);
    await expect(page.getByRole('heading', { name: 'Commande confirmée !' })).toBeVisible();
    await expect(page.getByText('Frais paiement à la livraison')).toBeVisible();
    await expect(page.getByText('Paiement à la livraison').first()).toBeVisible();
  });
});
