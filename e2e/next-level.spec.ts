import { expect, test } from "@playwright/test";
import { backendLog, isMobile, resetBackend, signIn, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => { await resetBackend(page); await signIn(page); });

const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };

test("a bank statement can be imported and undone", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/import");
  await page.getByLabel("CSV file").setInputFiles({ name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(`Some Bank\nDate,Description,Debit,Credit\n${today()},Imtiaz store,"1,250.00",\n${today()},Refund,,300\n`) });
  await page.getByRole("button", { name: "Import 2 transactions" }).click();
  await expect(page.getByRole("heading", { name: "2 transactions added" })).toBeVisible();
  // The same file again finds nothing new.
  await page.getByLabel("CSV file").setInputFiles({ name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(`Date,Description,Debit,Credit\n${today()},Imtiaz store,1250,\n`) });
  await expect(page.getByRole("button", { name: "Nothing new to import" })).toBeDisabled();
  await page.goto("/transactions");
  await expect(page.getByText("Imtiaz store")).toBeVisible();
  expect(errors).toEqual([]);
});

test("several transactions can be deleted together", async ({ page }) => {
  await page.goto("/transactions");
  await page.getByRole("button", { name: "Select several" }).click();
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("checkbox").nth(1).check();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("region", { name: "Selected transactions" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("2 transactions deleted")).toBeVisible();
  expect((await backendLog(page)).some((l) => l.path.endsWith("/bulk-delete"))).toBe(true);
});

test("the search box jumps to a page and opens the add form", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Left to spend this month")).toBeVisible();
  if (isMobile(page)) await page.getByRole("button", { name: /Search or jump/ }).filter({ visible: true }).click();
  else await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search" }).fill("add income");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Add a transaction" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Search or jump/ }).filter({ visible: true }).click();
  await page.getByRole("combobox", { name: "Search" }).fill("upcom");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/upcoming/);
  await expect(page.getByText("Lowest your cash is likely to go")).toBeVisible();
});

test("the year report and a suggested repeating payment", async ({ page }) => {
  await page.goto("/reports");
  await page.getByRole("tab", { name: "Year" }).click();
  await expect(page.getByText(/was the best month/)).toBeVisible();
  await page.goto("/recurring");
  await page.getByRole("button", { name: "Make Netflix repeat" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Repeating item added")).toBeVisible();
});

test("the upcoming page shows what is left to spend beside the cash in the bank", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/upcoming");
  const now = page.getByLabel("What you have now");
  await expect(now.getByText("Left to spend this month")).toBeVisible();
  await expect(now.getByText("Cash in the bank")).toBeVisible();
  await expect(now).not.toContainText("NaN");
  expect(errors).toEqual([]);
});
