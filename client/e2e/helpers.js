import { expect } from "@playwright/test";

export const PASSWORD = "Demo@12345";
export const SCREENSHOT_DIR = "e2e/screenshots";

/** Sign in through the real login form. */
export async function signIn(page, role, email = `${role}@demo.edutrack`) {
  await page.goto("/login");
  await page.getByLabel(role[0].toUpperCase() + role.slice(1), { exact: true }).check({ force: true });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
}

export async function signOut(page) {
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
}

export async function snap(page, name) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}.png`, fullPage: true });
}
