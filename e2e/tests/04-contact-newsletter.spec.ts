import { test, expect } from '@playwright/test';
import { waitForEmail } from './helpers/mailpit';
import { byPlaceholderVisible, dismissCookieBanner, uniqueEmail } from './helpers/ui';

test.describe('Contact & Newsletter (Scénario 7)', () => {
  test('Scénario 7 : Formulaire Contact (/contact) + Newsletter (accueil) + Mailpit', async ({
    page,
  }) => {
    const contactEmail = uniqueEmail('contact-s7');
    const newsletterEmail = uniqueEmail('news-s7');

    // 1. Formulaire Contact (/contact)
    await page.goto('/contact');
    await dismissCookieBanner(page);

    await byPlaceholderVisible(page, 'Votre nom').fill('Inès Bamba');
    await byPlaceholderVisible(page, 'votre@email.com').fill(contactEmail);
    await page.locator('select:visible').selectOption('PRODUCT');
    await byPlaceholderVisible(page, 'Votre message...').fill(
      'Bonjour, quelle chantilly conseillez-vous pour les cheveux très secs ?',
    );

    const contactPromise = page.waitForResponse(
      (res) => res.url().includes('/api/contact') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Envoyer le message' }).click();
    expect((await contactPromise).ok()).toBeTruthy();

    await expect(
      page.getByText(/Merci pour votre message ! Nous revenons vers vous/i),
    ).toBeVisible();

    const contactAck = await waitForEmail({
      to: contactEmail,
      subjectIncludes: 'reçu votre message',
    });
    expect(contactAck.HTML || contactAck.Text).toContain('Inès Bamba');

    // 2. Inscription Newsletter (bandeau accueil)
    await page.goto('/');
    const newsletterInput = byPlaceholderVisible(page, 'Votre adresse e-mail');
    await newsletterInput.scrollIntoViewIfNeeded();
    await newsletterInput.fill(newsletterEmail);

    const newsPromise = page.waitForResponse(
      (res) => res.url().includes('/api/newsletter/subscribe') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: "S'inscrire" }).click();
    expect((await newsPromise).ok()).toBeTruthy();

    await expect(
      page.getByText(/Merci ! Vous êtes inscrit\(e\) à la newsletter Saniya Beauty\./i).first(),
    ).toBeVisible();

    const newsEmail = await waitForEmail({
      to: newsletterEmail,
      subjectIncludes: 'newsletter',
    });
    expect(newsEmail.Subject.toLowerCase()).toContain('newsletter');
  });
});
