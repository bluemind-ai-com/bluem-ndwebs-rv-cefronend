import { NextRequest, NextResponse } from "next/server";
import { FILE_LIMITS } from "./attachments";
import { AI_LIMITS } from "./contract";

// The public AI service is a separate Render service. Keep this configurable so
// production can change providers without changing the client bundle.
const BACKEND = (process.env.AI_BACKEND_URL || "https://bluemind-ai-new.onrender.com/api").replace(/\/$/, "");
const SITE = "https://bluemindwebservice.com";
const TEST_SITE = process.env.TEST_SITE === "true";
const ALLOWED_SITES = new Set([SITE, "https://bluemindwebservice.com", "https://www.bluemindwebservice.com"]);
export const AI_VISITOR_COOKIE = "__Host-bluemind_ai_visitor";
const AI_ACCESS_COOKIE = "__Host-bluemind_ai_access";
const AI_REFRESH_COOKIE = "__Host-bluemind_ai_refresh";
const ACCESS_MAX_AGE = 60 * 15;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;
const secure = process.env.NODE_ENV === "production";
const error = (status: number, code: string) => NextResponse.json({ code }, { status, headers: { "Cache-Control": "no-store" } });
function cookieValue(request: Request, name: string) {
  const cookies = request.headers.get("cookie") || "";
  const pair = cookies.split(";").map(value => value.trim()).find(value => value.startsWith(`${name}=`));
  return pair ? pair.slice(name.length + 1) : "";
}
function decodedCookieValue(request: Request, name: string) {
  const value = cookieValue(request, name);
  try { return decodeURIComponent(value); } catch { return ""; }
}
function validToken(value: string) { return /^[A-Za-z0-9_.-]{32,4096}$/.test(value); }
function authCookie(name: string, value: string, maxAge: number) {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; ${secure ? "Secure; " : ""}SameSite=Lax`;
}

function jwtExpired(token: string) {
  const payload = token.split(".")[1];
  if (!payload) return true;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof value.exp === "number" && value.exp * 1000 <= Date.now() + 10000;
  } catch { return true; }
}

type AuthTokens = { access: string; cookies: string[] };

async function readAuthPayload(response: Response) {
  const value = await response.json().catch(() => null) as { data?: { token?: unknown; refreshToken?: unknown } } | null;
  const token = value?.data?.token;
  const refreshToken = value?.data?.refreshToken;
  if (typeof token !== "string" || !validToken(token)) throw new Error("auth");
  return {
    access: token,
    refresh: typeof refreshToken === "string" && validToken(refreshToken) ? refreshToken : "",
  };
}

async function backendAuth(request: Request, signal: AbortSignal): Promise<AuthTokens> {
  const access = decodedCookieValue(request, AI_ACCESS_COOKIE);
  const refresh = decodedCookieValue(request, AI_REFRESH_COOKIE);
  if (validToken(access) && !jwtExpired(access)) return { access, cookies: [] };

  if (validToken(refresh)) {
    const renewed = await fetch(`${BACKEND}/auth/refresh`, {
      method: "POST", body: JSON.stringify({ refreshToken: refresh }),
      headers: { "Content-Type": "application/json" }, cache: "no-store", redirect: "error", signal,
    }).catch(() => null);
    if (renewed?.ok) {
      const value = await readAuthPayload(renewed).catch(() => null);
      if (value) return {
        access: value.access,
        cookies: [authCookie(AI_ACCESS_COOKIE, value.access, ACCESS_MAX_AGE), ...(value.refresh ? [authCookie(AI_REFRESH_COOKIE, value.refresh, REFRESH_MAX_AGE)] : [])],
      };
    }
  }

  const guest = await fetch(`${BACKEND}/auth/guest`, {
    method: "POST", body: "{}", headers: { "Content-Type": "application/json" },
    cache: "no-store", redirect: "error", signal,
  });
  if (!guest.ok) throw new Error("auth");
  const value = await readAuthPayload(guest);
  return {
    access: value.access,
    cookies: [authCookie(AI_ACCESS_COOKIE, value.access, ACCESS_MAX_AGE), ...(value.refresh ? [authCookie(AI_REFRESH_COOKIE, value.refresh, REFRESH_MAX_AGE)] : [])],
  };
}

function backendErrorCode(status: number, value: unknown) {
  const code = typeof value === "object" && value && "error" in value && typeof (value as { error?: unknown }).error === "object" && (value as { error?: { code?: unknown } }).error
    ? (value as { error: { code?: unknown } }).error.code : undefined;
  if (status === 413 || code === "MESSAGE_TOO_LONG" || code === "PAYLOAD_TOO_LARGE" || code === "REQUEST_TOO_LARGE" || code === "CONTEXT_TOO_LONG") return "too_long";
  if (status === 429 || code === "RATE_LIMITED") return "rate";
  if (status === 400 || code === "VALIDATION_ERROR") return "invalid";
  if (status === 401 || status === 403 || status === 404) return "unavailable";
  return "failed";
}

function responseError(status: number, value: unknown) {
  return error(status === 401 || status === 403 ? 503 : status, backendErrorCode(status, value));
}

function promptFromTurns(messages: unknown) {
  if (!Array.isArray(messages) || !messages.length) return null;
  if (messages.length > AI_LIMITS.turns) return "too_long";
  const turns = messages.filter((item): item is { role: "user" | "assistant"; content: string; attachments?: unknown[] } => Boolean(item && typeof item === "object"
    && (((item as { role?: unknown }).role === "user") || (item as { role?: unknown }).role === "assistant")
    && typeof (item as { content?: unknown }).content === "string"
    && (Boolean((item as { content: string }).content.trim()) || Boolean((item as { attachments?: unknown[] }).attachments?.length))));
  if (turns.length !== messages.length || turns[0]?.role !== "user" || turns.at(-1)?.role !== "user") return null;
  let totalChars = 0;
  for (const turn of turns) {
    const contentLength = turn.content.length;
    const maximum = turn.role === "user" ? AI_LIMITS.messageChars : AI_LIMITS.assistantChars;
    if (contentLength > maximum) return "too_long";
    totalChars += contentLength;
  }
  if (totalChars > AI_LIMITS.contextChars) return "too_long";
  if (turns.some(turn => turn.attachments?.length)) return "__ATTACHMENTS__";
  const latest = turns.at(-1)!.content.trim();
  const previous = turns.slice(0, -1).slice(-8).map(turn => `${turn.role === "assistant" ? "BlueMind AI" : "Visitor"}: ${turn.content.trim()}`).join("\n\n");
  const prompt = previous ? `Previous conversation:\n${previous}\n\nVisitor's latest message:\n${latest}` : latest;
  return prompt.slice(-7900);
}

function sseBlocks(buffer: string) {
  const blocks: string[] = [];
  let separator = buffer.indexOf("\n\n");
  while (separator >= 0) {
    blocks.push(buffer.slice(0, separator));
    buffer = buffer.slice(separator + 2);
    separator = buffer.indexOf("\n\n");
  }
  return { blocks, rest: buffer };
}

function parseSseBlock(block: string) {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (!data.length) return null;
  try { return { event, value: JSON.parse(data.join("\n")) as Record<string, unknown> }; }
  catch { return null; }
}

function isTestRequest(request: NextRequest) {
  return TEST_SITE || request.nextUrl.hostname.includes("-git-test-") || request.nextUrl.hostname.endsWith(".test.bluemindwebservice.com");
}

function testResponse(request: NextRequest) {
  const locale = (request.headers.get("accept-language") || "").toLowerCase();
  const text = locale.startsWith("ar")
    ? "رد تجريبي: أستطيع مساعدتك في ترتيب فكرة موقعك، واختيار الصفحات التي تحتاجها، وتجهيز تفاصيل مشروعك."
    : locale.startsWith("sv")
      ? "Testsvar: Jag kan hjälpa dig att strukturera din webbplatsidé, välja sidor och förbereda projektdetaljer."
      : "Test response: I can help organize your website idea, choose the pages you need, and prepare your project details.";
  const encoder = new TextEncoder();
  const words = text.split(" ");
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let index = 0; index < words.length; index += 1) {
          controller.enqueue(encoder.encode(JSON.stringify({ type: "delta", text: `${index ? " " : ""}${words[index]}` }) + "\n"));
          await new Promise(resolve => setTimeout(resolve, 28));
        }
        controller.enqueue(encoder.encode('{"type":"done"}\n'));
        controller.close();
      } catch { controller.error(new Error("test stream failed")); }
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store, no-transform", "X-Content-Type-Options": "nosniff" } });
}

async function readBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new Error("too_long");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid");
  const chunks: Uint8Array[] = [];
  let size = 0;
  let expired = false;
  const timer = setTimeout(() => { expired = true; void reader.cancel().catch(() => {}); }, 15000);
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (expired) throw new Error("timeout");
      if (done) break;
      size += value.length;
      if (size > limit) throw new Error("too_long");
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally { clearTimeout(timer); await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

// This route forwards only AI traffic. The OpenAI key and execution stay on Render.
export async function proxyAi(request: NextRequest) {
  const testSite = isTestRequest(request);
  const origin = request.headers.get("origin");
  if (request.method !== "POST") return error(405, "invalid");
  const requestOrigin = new URL(request.url).origin;
  if (!origin || (secure ? (testSite ? origin !== requestOrigin : !ALLOWED_SITES.has(origin)) : origin !== requestOrigin)) return error(403, "invalid");
  if (request.method === "POST" && request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return error(415, "invalid");
  if (testSite) {
    await request.clone().text().catch(() => "");
    return testResponse(request);
  }
  let body: string | undefined;
  let prompt: string | null = null;
  try {
    body = await readBody(request, FILE_LIMITS.bodyBytes);
    const parsed = JSON.parse(body);
    prompt = promptFromTurns(parsed?.messages);
    if (prompt === "too_long") return error(413, "too_long");
    if (!prompt) return error(400, "invalid");
    if (prompt === "__ATTACHMENTS__") return error(415, "attachment_invalid");
    if (Buffer.byteLength(body) > FILE_LIMITS.bodyBytes) return error(413, "too_long");
  }
  catch (caught) {
    if (caught instanceof Error && caught.message === "timeout") return error(504, "timeout");
    if (caught instanceof Error && caught.message === "too_long") return error(413, "too_long");
    return error(400, "invalid");
  }
  let timedOut = false;
  try {
    const timeoutSignal = AbortSignal.timeout(60000);
    timeoutSignal.addEventListener("abort", () => { timedOut = true; }, { once: true });
    const signal = AbortSignal.any([request.signal, timeoutSignal]);
    const auth = await backendAuth(request, signal).catch(() => null);
    if (!auth) return error(timedOut ? 504 : 503, timedOut ? "timeout" : "unavailable");
    const response = await fetch(`${BACKEND}/chat/stream`, {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: { Authorization: `Bearer ${auth.access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: prompt,
        mode: "general",
        metadata: {
          source: request.headers.get("x-ai-source") || "public-website",
          client: "bluemindwebservice.com",
        },
      }),
    });
    if (!response.ok) {
      const value = await response.json().catch(() => null);
      const result = responseError(response.status, value);
      if (response.status === 429) result.headers.set("Retry-After", "60");
      return result;
    }
    if (!response.body) return error(502, "failed");

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const reader = response.body!.getReader();
        let buffer = "";
        let sentDone = false;
        const emit = (value: Record<string, unknown>) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
        try {
          while (!sentDone) {
            const chunk = await reader.read();
            buffer += decoder.decode(chunk.value, { stream: !chunk.done });
            const parsed = sseBlocks(buffer);
            buffer = parsed.rest;
            for (const block of parsed.blocks) {
              const event = parseSseBlock(block);
              if (!event) continue;
              if (event.event === "delta" && typeof event.value.token === "string") emit({ type: "delta", text: event.value.token });
              if (event.event === "error") {
                emit({ type: "error", code: backendErrorCode(500, { error: event.value }) });
                emit({ type: "done" });
                sentDone = true;
                break;
              }
              if (event.event === "done") {
                emit({ type: "done" });
                sentDone = true;
                break;
              }
            }
            if (chunk.done) break;
          }
          if (!sentDone) emit({ type: "done" });
          controller.close();
        } catch (streamError) {
          if (!request.signal.aborted) {
            emit({ type: "error", code: timedOut ? "timeout" : "failed" });
            emit({ type: "done" });
            controller.close();
          } else controller.error(streamError);
        } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
      },
    });
    const headers = new Headers({ "Content-Type": "application/x-ndjson", "Cache-Control": "no-store, no-transform", "X-Content-Type-Options": "nosniff" });
    for (const cookie of auth.cookies) headers.append("Set-Cookie", cookie);
    return new Response(stream, { status: 200, headers });
  } catch { return error(timedOut ? 504 : 503, timedOut ? "timeout" : "unavailable"); }
}

export async function proxyConversations(request: NextRequest, path = "") {
  const testSite = TEST_SITE || request.nextUrl.hostname.includes("-git-test-") || request.nextUrl.hostname.endsWith(".test.bluemindwebservice.com");
  const origin = request.headers.get("origin");
  // Same-origin GET requests commonly omit Origin (notably in Safari). The
  // backend still requires the customer/visitor identity, so an absent
  // Origin is safe here; explicit cross-site origins remain rejected.
  const fetchSite = request.headers.get("sec-fetch-site");
  const requestOrigin = new URL(request.url).origin;
  if (fetchSite === "cross-site" || (origin && (secure ? (testSite ? origin !== requestOrigin : !ALLOWED_SITES.has(origin)) : origin !== requestOrigin))) return error(403, "invalid");
  if (request.method !== "GET") return error(405, "invalid");
  if (testSite) return path ? error(404, "invalid") : NextResponse.json({ conversations: [] }, { headers: { "Cache-Control": "no-store, private" } });
  // Public conversations are kept in the current browser session by the AI
  // workspace. Do not call the unrelated customer API or expose guest history
  // through a second persistence path.
  if (path) return error(404, "unavailable");
  return NextResponse.json({ conversations: [] }, { headers: { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" } });
}
