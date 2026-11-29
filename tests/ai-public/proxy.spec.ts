import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { proxyAi } from "../../app/lib/ai/proxy";

const origin = "https://bluemindwebservice.com";
const realFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = realFetch; });

function req(body: unknown, source = origin) {
  return new NextRequest(`${origin}/api/ai/chat`, {
    method: "POST",
    headers: { Origin: source, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function token(exp = Math.floor(Date.now() / 1000) + 900) {
  const payload = Buffer.from(JSON.stringify({ exp }), "utf8").toString("base64url");
  return `header.${payload}.signature-for-ai-proxy-test`;
}

const access = token();
const refresh = `refresh-token-for-ai-proxy-test-${"x".repeat(24)}`;
function authResponse() {
  return Response.json({ success: true, data: { token: access, refreshToken: refresh } }, { status: 201 });
}
function streamResponse() {
  return new Response([
    "event: connected\n",
    'data: {"mode":"sse"}\n\n',
    "event: delta\n",
    'data: {"token":"fixture"}\n\n',
    "event: done\n",
    'data: {}\n\n',
  ].join(""), { headers: { "Content-Type": "text/event-stream" } });
}

test("public proxy rejects cross-site and oversized requests before backend calls", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw Error("Must not call backend"); };
  expect((await proxyAi(req({}, "https://evil.test"))).status).toBe(403);
  expect((await proxyAi(req({ messages: "x".repeat(81000) }))).status).toBe(400);
  expect(called).toBe(false);
});

test("public proxy does not label malformed or empty messages as too long", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw Error("Must not call backend"); };
  const response = await proxyAi(req({ messages: [{ role: "user", content: "   " }] }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ code: "invalid" });
  expect(called).toBe(false);
});

test("public proxy returns too_long only when a message exceeds its limit", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw Error("Must not call backend"); };
  const response = await proxyAi(req({ messages: [{ role: "user", content: "x".repeat(4001) }] }));
  expect(response.status).toBe(413);
  expect(await response.json()).toEqual({ code: "too_long" });
  expect(called).toBe(false);
});

test("public proxy creates a guest session and converts backend SSE to the UI NDJSON contract", async () => {
  const body = { messages: [{ role: "user", content: "hello" }, { role: "assistant", content: "Previous reply" }, { role: "user", content: "Follow-up" }] };
  const calls: string[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).endsWith("/auth/guest")) return authResponse();
    expect(String(url)).toBe("https://bluemind-ai-new.onrender.com/api/chat/stream");
    expect(new Headers(options?.headers).get("authorization")).toBe(`Bearer ${access}`);
    expect(new Headers(options?.headers).get("origin")).toBeNull();
    expect(JSON.parse(String(options?.body))).toEqual({
      message: "Previous conversation:\nVisitor: hello\n\nBlueMind AI: Previous reply\n\nVisitor's latest message:\nFollow-up",
      mode: "general",
      metadata: { source: "public-website", client: "bluemindwebservice.com" },
    });
    return streamResponse();
  };
  const response = await proxyAi(req(body));
  const text = await response.text();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/x-ndjson");
  expect(text).toContain('{"type":"delta","text":"fixture"}');
  expect(text).toContain('{"type":"done"}');
  expect(text).not.toContain("signature-for-ai-proxy-test");
  expect(calls).toEqual([
    "https://bluemind-ai-new.onrender.com/api/auth/guest",
    "https://bluemind-ai-new.onrender.com/api/chat/stream",
  ]);
  expect(response.headers.get("set-cookie")).toContain("__Host-bluemind_ai_access=");
});

test("a valid AI access cookie skips guest creation and preserves the backend error contract", async () => {
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    expect(String(url)).toBe("https://bluemind-ai-new.onrender.com/api/chat/stream");
    return Response.json({ success: false, error: { code: "RATE_LIMITED" } }, { status: 429 });
  };
  const response = await proxyAi(new NextRequest(`${origin}/api/ai/chat`, {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie: `__Host-bluemind_ai_access=${encodeURIComponent(access)}`,
    },
    body: JSON.stringify({ messages: [{ role: "user", content: "hello" }] }),
  }));
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ code: "rate" });
  expect(response.headers.get("retry-after")).toBe("60");
  expect(calls).toBe(1);
});

test("non-image attachments are rejected by the public image-chat contract", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw Error("Must not call backend"); };
  const response = await proxyAi(req({ messages: [{ role: "user", content: "", attachments: [{ name: "notes.txt", type: "text/plain", data: "dGVzdA==" }] }] }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ code: "attachment_invalid" });
  expect(called).toBe(false);
});

test("public proxy uploads an image, sends its id with the message, and returns one attachment event", async () => {
  const data = readFileSync(path.join(__dirname, "fixtures", "sample.png")).toString("base64");
  const calls: string[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).endsWith("/auth/guest")) return authResponse();
    if (String(url).endsWith("/images/upload-binary")) {
      expect(new Headers(options?.headers).get("content-type")).toBe("image/png");
      expect(Buffer.from(options?.body as ArrayBuffer).length).toBeGreaterThan(0);
      return Response.json({ success: true, data: { image: {
        id: "507f1f77bcf86cd799439011", originalName: "sample.png", mimeType: "image/png", sizeBytes: 128,
        width: 2, height: 2, url: "/api/images/507f1f77bcf86cd799439011/file"
      } } }, { status: 201 });
    }
    expect(String(url)).toBe("https://bluemind-ai-new.onrender.com/api/chat/stream");
    expect(JSON.parse(String(options?.body))).toMatchObject({
      message: "Describe this image",
      imageIds: ["507f1f77bcf86cd799439011"],
      mode: "general",
    });
    return new Response([
      "event: ready\n",
      'data: {"conversation":{"conversationId":"507f1f77bcf86cd799439012"}}\n\n',
      "event: delta\n",
      'data: {"token":"done"}\n\n',
      "event: done\n",
      'data: {}\n\n',
    ].join(""), { headers: { "Content-Type": "text/event-stream" } });
  };
  const response = await proxyAi(req({ messages: [{ role: "user", content: "Describe this image", attachments: [{ name: "sample.png", type: "image/png", data }] }] }));
  const text = await response.text();
  expect(response.status).toBe(200);
  expect(text).toContain('"type":"attachments"');
  expect(text).toContain('"imageId":"507f1f77bcf86cd799439011"');
  expect(text).toContain('"type":"conversation"');
  expect(text).toContain('"type":"delta","text":"done"');
  expect(calls).toEqual([
    "https://bluemind-ai-new.onrender.com/api/auth/guest",
    "https://bluemind-ai-new.onrender.com/api/images/upload-binary",
    "https://bluemind-ai-new.onrender.com/api/chat/stream",
  ]);
});

test("production custom domains remain accepted for same-origin requests", async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/guest")) return authResponse();
    return streamResponse();
  };
  const response = await proxyAi(new NextRequest("https://www.bluemindwebservice.com/api/ai/chat", {
    method: "POST",
    headers: { Origin: "https://www.bluemindwebservice.com", "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "domain routing fixture" }] }),
  }));
  expect(response.status).toBe(200);
});
