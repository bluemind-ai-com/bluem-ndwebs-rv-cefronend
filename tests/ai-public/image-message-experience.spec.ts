import { expect, test } from "@playwright/test";
import path from "node:path";

const fixture = (name: string) => path.join(__dirname, "fixtures", name);
const conversationId = "507f1f77bcf86cd799439012";
const imageId = "507f1f77bcf86cd799439011";

function stream() {
  return [
    `{"type":"attachments","attachments":[{"name":"sample.png","type":"image/png","imageId":"${imageId}","url":"/api/ai/images/${imageId}/file","size":3078,"width":2,"height":2},{"name":"sample.jpg","type":"image/jpeg","imageId":"507f1f77bcf86cd799439015","url":"/api/ai/images/507f1f77bcf86cd799439015/file","size":1470,"width":2,"height":2}]}`,
    `{"type":"conversation","conversationId":"${conversationId}"}`,
    `{"type":"delta","text":"I can see the image."}`,
    `{"type":"done"}`,
  ].join("\n") + "\n";
}

function savedConversation() {
  return {
    conversationId,
    title: "Describe this image",
    messages: [
      {
        id: "507f1f77bcf86cd799439013",
        role: "user",
        content: "Describe this image",
        metadata: {
          inputText: "Describe this image",
          attachments: [{ id: imageId, originalName: "sample.png", mimeType: "image/png", url: `/api/ai/images/${imageId}/file`, sizeBytes: 3078, width: 2, height: 2 }],
        },
      },
      { id: "507f1f77bcf86cd799439014", role: "assistant", content: "I can see the image.", metadata: {} },
    ],
  };
}

test("image preview stays separate from the composer and sends one visual message", async ({ page }) => {
  await page.route("**/api/ai/chat", route => route.fulfill({ contentType: "application/x-ndjson", body: stream() }));
  await page.goto("/ask-ai");
  await page.getByLabel("Add photo / image", { exact: true }).setInputFiles([fixture("sample.png"), fixture("sample.jpg")]);

  const selected = page.getByLabel("Selected attachments", { exact: true });
  await expect(selected.getByRole("img")).toHaveCount(2);
  expect(await selected.evaluate(element => Boolean(element.querySelector("img")?.closest("form")))).toBe(false);
  await expect(selected.locator("img").first()).toHaveCSS("object-fit", "contain");
  await expect(selected.locator("img").first()).toHaveCSS("border-radius", "12px");

  await selected.getByRole("button", { name: "Open image sample.png", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Image viewer: sample.png", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Image viewer: sample.png", exact: true })).toBeHidden();

  await page.getByRole("textbox", { name: "Message", exact: true }).fill("Describe this image");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  const message = page.getByRole("article", { name: "Your message", exact: true });
  await expect(message.getByLabel("Message attachments", { exact: true }).getByRole("img")).toHaveCount(2);
  await expect(message.locator('[class*="messageText"]')).toHaveCSS("background-color", "rgb(20, 45, 78)");
  await expect(message.locator("textarea")).toHaveCount(0);
  await expect(message.locator("p")).toHaveText("Describe this image");
});

test("image and text remain separated after loading the saved conversation", async ({ page }) => {
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: savedConversation() } }));
  await page.goto(`/ask-ai?conversation=${conversationId}`);
  const message = page.getByRole("article", { name: "Your message", exact: true });
  await expect(message.getByLabel("Message attachments", { exact: true }).getByRole("img")).toHaveCount(1);
  await expect(message.locator('[class*="messageText"]')).toHaveCSS("background-color", "rgb(20, 45, 78)");
  await page.reload();
  await expect(page.getByRole("article", { name: "Your message", exact: true }).getByLabel("Message attachments", { exact: true }).getByRole("img")).toHaveCount(1);
});

test("image-only saved messages do not render an empty text bubble", async ({ page }) => {
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: {
    ...savedConversation(),
    messages: [{ ...savedConversation().messages[0], content: "Please analyze the attached image.", metadata: { inputText: "", attachments: savedConversation().messages[0].metadata.attachments } }],
  } } }));
  await page.goto(`/ask-ai?conversation=${conversationId}`);
  const message = page.getByRole("article", { name: "Your message", exact: true });
  await expect(message.getByLabel("Message attachments", { exact: true }).getByRole("img")).toHaveCount(1);
  await expect(message.locator('[class*="messageText"]')).toHaveCount(0);
});
