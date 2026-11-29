import { expect, test } from "@playwright/test";
import path from "node:path";

const reply = '{"type":"delta","text":"Fixture reply"}\n{"type":"done"}\n';
const fixture = path.join(__dirname, "fixtures", "sample.png");

for (const width of [375, 1440]) test(`new user messages fly from the composer at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.route("**/api/ai/chat", route => route.fulfill({ contentType: "application/x-ndjson", body: reply }));
  await page.goto("/ask-ai");
  const cookieReject = page.getByRole("button", { name: "Reject all", exact: true });
  await cookieReject.waitFor({ state: "visible", timeout: 2500 }).catch(() => {});
  if (await cookieReject.isVisible().catch(() => false)) await cookieReject.click({ force: true });

  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill(width === 375 ? "A short Arabic رسالة" : "A longer message that should still travel as one complete user bubble without changing its final layout.");
  const request = page.waitForRequest("**/api/ai/chat");
  await input.press("Enter");

  const flight = page.locator("[data-user-message-flight]");
  await expect(flight).toHaveAttribute("data-user-message-flight", "moving");
  await expect(flight).toBeVisible();
  await expect(page.locator('[data-flight-placeholder="true"]')).toHaveCount(1);
  await expect(page.locator('[data-flight-placeholder="true"]')).toHaveCSS("visibility", "hidden");
  await request;
  await expect(flight).toHaveCount(0, { timeout: 1000 });
  await expect(page.getByRole("article", { name: "Your message", exact: true })).toHaveCount(1);
  await expect(page.locator('[data-flight-placeholder="true"]')).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("");
  await expect(page.getByRole("heading", { name: "BlueMind AI", exact: true })).not.toBeVisible();
});

test("restored conversations do not replay the user-message flight", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/ai/conversations/restored", route => route.fulfill({ json: {
    conversation: {
      id: "restored", title: "Restored", messages: [{ id: "user-1", role: "user", text: "An older message", complete: true }],
    },
  } }));
  await page.goto("/ask-ai?conversation=restored");
  await expect(page.getByRole("article", { name: "Your message", exact: true })).toHaveCount(1);
  await expect(page.locator("[data-user-message-flight]")).toHaveCount(0);
});

test("attachment messages use the same single flight", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.route("**/api/ai/chat", route => route.fulfill({ contentType: "application/x-ndjson", body: reply }));
  await page.goto("/ask-ai");
  const cookieReject = page.getByRole("button", { name: "Reject all", exact: true });
  await cookieReject.waitFor({ state: "visible", timeout: 2500 }).catch(() => {});
  if (await cookieReject.isVisible().catch(() => false)) await cookieReject.click({ force: true });
  await page.locator('input[type="file"]').first().setInputFiles(fixture);
  await expect(page.getByLabel("Selected attachments")).toBeVisible();
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Send this image");
  await input.press("Enter");
  await expect(page.locator("[data-user-message-flight]")).toHaveAttribute("data-user-message-flight", "moving");
  await expect(page.locator("[data-user-message-flight]")).toBeVisible();
  await expect(page.locator("[data-user-message-flight]")).toHaveCount(0, { timeout: 1000 });
  await expect(page.getByLabel("Message attachments").getByRole("img")).toHaveCount(1);
});
