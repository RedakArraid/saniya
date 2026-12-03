import { Locator, Page } from '@playwright/test';

export async function dismissCookieBanner(page: Page) {
  const acceptBtn = page.getByRole('button', { name: 'Accepter', exact: true });
  if (await acceptBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await acceptBtn.click();
  }
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}@saniya-e2e.test`;
}

export function byPlaceholderVisible(page: Page, placeholder: string): Locator {
  return page.locator(`input[placeholder="${placeholder}"]:visible, textarea[placeholder="${placeholder}"]:visible`);
}

export async function fillShippingAddress(
  page: Page,
  data: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    line1: string;
    postalCode: string;
    city: string;
    country?: string;
  },
) {
  await byPlaceholderVisible(page, 'Votre prénom').fill(data.firstName);
  await byPlaceholderVisible(page, 'Votre nom').fill(data.lastName);
  await byPlaceholderVisible(page, 'votre@email.com').fill(data.email);
  await byPlaceholderVisible(page, '06 00 00 00 00').fill(data.phone);
  await byPlaceholderVisible(page, 'Numéro et nom de rue').fill(data.line1);
  await byPlaceholderVisible(page, '75012').fill(data.postalCode);
  await byPlaceholderVisible(page, 'Votre ville').fill(data.city);
  if (data.country) {
    await page.locator('select:visible').first().selectOption(data.country);
  }
}
