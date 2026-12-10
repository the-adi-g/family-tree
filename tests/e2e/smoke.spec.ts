/**
 * Smoke test — relies on a configured dev server with a DB.
 *
 * Two minimal flows:
 *   1. Visiting `/` while signed out redirects to `/login`.
 *   2. The login page renders the magic-link form and the owner email contact.
 *
 * Deeper E2E (signing in via magic link, adding people, editing) requires a
 * real email inbox + DB, so they're not in this v1 smoke.
 */
import { test, expect } from "@playwright/test";

test("unauthenticated home redirects to /login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading")).toContainText(/Khaandaan/i);
});

test("login form is rendered with a contact link and no email address", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/Send sign-in link/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Get in touch" })).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await expect(page.locator("body")).not.toContainText("@gmail.com");
});
