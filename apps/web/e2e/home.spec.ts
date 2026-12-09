import { expect, test } from "@playwright/test";

test("home page loads and reaches the API", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Collaborative Trip & Expense Splitter web (Portfolio / Social)" })).toBeVisible();
  await expect(page.getByTestId("api-status")).toHaveText("API: ok");
});
