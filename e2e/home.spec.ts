import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test('should display the TripBi landing page', async ({ page }) => {
    await page.goto('/');

    // Check that the page title or app name is visible
    await expect(page.getByRole('heading', { name: 'TripBi' })).toBeVisible();
  });

  test('should show sign in button when not authenticated', async ({ page }) => {
    await page.goto('/');

    // Check for sign in button
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });
});
