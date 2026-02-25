import { expect, test } from "playwright/test";

test("authenticated app route renders for E2E user", async ({ page }) => {
  const response = await page.goto("/app/e2e-fixtures", {
    waitUntil: "networkidle",
  });

  expect(response).not.toBeNull();
  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/app\/e2e-fixtures$/);
  await expect(page).not.toHaveURL(/\/auth(?:\/|$|\?)/);
});
