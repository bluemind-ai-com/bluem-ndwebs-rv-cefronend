import { NextRequest, NextResponse } from "next/server";
import { FILE_LIMITS } from "./attachments";
import { AI_LIMITS } from "./contract";
import type { Attachment } from "./attachments";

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
  if (status === 429 || code === "RATE_LIMITED" || code === "VOICE_SESSION_RATE_LIMITED") return "rate";
  if (status === 400 || code === "VALIDATION_ERROR") return "invalid";
  if (status === 401 || status === 403 || status === 404) return "unavailable";
  return "failed";
}

function responseError(status: number, value: unknown) {
  return error(status === 401 || status === 403 ? 503 : status, backendErrorCode(status, value));
}

function attachmentError(status = 400) {
  return error(status, "attachment_invalid");
}

class ProxyAttachmentError extends Error {
  constructor(public status = 400) {
    super("attachment_invalid");
  }
}

function appendCookies(response: Response, cookies: string[]) {
  for (const cookie of cookies) response.headers.append("Set-Cookie", cookie);
  return response;
}

function backendConversationId(request: Request) {
  const value = request.headers.get("x-ai-conversation-id") || "";
  return /^[0-9a-fA-F]{24}$/.test(value) ? value : undefined;
}

type PromptContext = { prompt: string; attachments: Attachment[]; clientMessageId?: string };

function promptFromTurns(messages: unknown, persistedConversation = false): PromptContext | "too_long" | null {
  if (!Array.isArray(messages) || !messages.length) return null;
  if (messages.length > AI_LIMITS.turns) return "too_long";
  const turns = messages.filter((item): item is { id?: string; role: "user" | "assistant"; content: string; attachments?: Attachment[] } => Boolean(item && typeof item === "object"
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
  const latest = turns.at(-1)!.content.trim();
  const latestAttachments = Array.isArray(turns.at(-1)!.attachments) ? turns.at(-1)!.attachments! : [];
  const previous = turns.slice(0, -1).slice(-8).map(turn => `${turn.role === "assistant" ? "BlueMind AI" : "Visitor"}: ${turn.content.trim()}`).join("\n\n");
  const prompt = persistedConversation ? latest : previous ? `Previous conversation:\n${previous}\n\nVisitor's latest message:\n${latest}` : latest;
  const rawClientMessageId = turns.at(-1)?.id;
  return {
    prompt: prompt.slice(-7900),
    attachments: latestAttachments,
    ...(typeof rawClientMessageId === "string" && rawClientMessageId ? { clientMessageId: rawClientMessageId.slice(0, 120) } : {})
  };
}

function safeAttachment(value: unknown): Attachment | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<Attachment>;
  if (typeof item.name !== "string" || typeof item.type !== "string") return null;
  if (!item.type.startsWith("image/")) return null;
  if (item.imageId && typeof item.imageId !== "string") return null;
  if (!item.data && !item.imageId) return null;
  return {
    name: item.name.slice(0, 180), type: item.type,
    ...(typeof item.data === "string" ? { data: item.data } : {}),
    ...(typeof item.imageId === "string" ? { imageId: item.imageId } : {}),
    ...(typeof item.width === "number" ? { width: item.width } : {}),
    ...(typeof item.height === "number" ? { height: item.height } : {}),
    ...(typeof item.size === "number" ? { size: item.size } : {}),
  };
}

function publicImageAttachment(image: Record<string, unknown>) {
  const id = typeof image.id === "string" ? image.id : "";
  const type = typeof image.mimeType === "string" ? image.mimeType : "image/*";
  const name = typeof image.originalName === "string" ? image.originalName : "image";
  return {
    name,
    type,
    imageId: id,
    url: `/api/ai/images/${encodeURIComponent(id)}/file`,
    ...(typeof image.sizeBytes === "number" ? { size: image.sizeBytes } : {}),
    ...(typeof image.width === "number" ? { width: image.width } : {}),
    ...(typeof image.height === "number" ? { height: image.height } : {}),
  } satisfies Attachment;
}

async function uploadImages(auth: AuthTokens, attachments: Attachment[], signal: AbortSignal, clientMessageId?: string) {
  const uploaded: Attachment[] = [];
  for (const attachment of attachments) {
    if (attachment.imageId && /^[0-9a-fA-F]{24}$/.test(attachment.imageId)) {
      uploaded.push({ ...attachment, url: `/api/ai/images/${encodeURIComponent(attachment.imageId)}/file` });
      continue;
    }
    if (!attachment.data || !/^[A-Za-z0-9+/]+={0,2}$/.test(attachment.data)) throw new ProxyAttachmentError();
    const buffer = Buffer.from(attachment.data, "base64");
    if (!buffer.length || buffer.length > FILE_LIMITS.fileBytes) throw new ProxyAttachmentError(413);
    const response = await fetch(`${BACKEND}/images/upload-binary`, {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: {
        Authorization: `Bearer ${auth.access}`,
        "Content-Type": attachment.type,
        "X-File-Name": encodeURIComponent(attachment.name),
        ...(clientMessageId ? { "X-Client-Message-Id": clientMessageId.slice(0, 120) } : {}),
        ...(typeof attachment.width === "number" ? { "X-Image-Width": String(attachment.width) } : {}),
        ...(typeof attachment.height === "number" ? { "X-Image-Height": String(attachment.height) } : {}),
      },
      body: buffer,
    });
    if (!response.ok) throw new ProxyAttachmentError(response.status === 413 ? 413 : 400);
    const value = await response.json().catch(() => null) as { data?: { image?: Record<string, unknown> } } | null;
    if (!value?.data?.image) throw new ProxyAttachmentError(502);
    uploaded.push(publicImageAttachment(value.data.image));
  }
  return uploaded;
}

function imageUrlForFrontend(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(imageUrlForFrontend);
  const result = { ...(value as Record<string, unknown>) };
  if (typeof result.id === "string" && typeof result.url === "string" && result.url.includes("/api/images/")) {
    result.url = `/api/ai/images/${encodeURIComponent(result.id)}/file`;
  }
  if (Array.isArray(result.attachments)) result.attachments = result.attachments.map(imageUrlForFrontend);
  if (result.metadata && typeof result.metadata === "object") result.metadata = imageUrlForFrontend(result.metadata);
  if (result.messages && Array.isArray(result.messages)) result.messages = result.messages.map(imageUrlForFrontend);
  return result;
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
  let parsedBody: { messages?: unknown } | null = null;
  let promptContext: PromptContext | null = null;
  try {
    body = await readBody(request, FILE_LIMITS.bodyBytes);
    parsedBody = JSON.parse(body) as { messages?: unknown };
    const parsed = promptFromTurns(parsedBody?.messages, Boolean(backendConversationId(request)));
    if (parsed === "too_long") return error(413, "too_long");
    if (!parsed) return error(400, "invalid");
    promptContext = parsed;
    if (Buffer.byteLength(body) > FILE_LIMITS.bodyBytes) return error(413, "too_long");
  }
  catch (caught) {
    if (caught instanceof Error && caught.message === "timeout") return error(504, "timeout");
    if (caught instanceof Error && caught.message === "too_long") return error(413, "too_long");
    return error(400, "invalid");
  }
  let timedOut = false;
  let authForResponse: AuthTokens | null = null;
  try {
    const timeoutSignal = AbortSignal.timeout(60000);
    timeoutSignal.addEventListener("abort", () => { timedOut = true; }, { once: true });
    const signal = AbortSignal.any([request.signal, timeoutSignal]);
    const attachments = (promptContext?.attachments || []).map(safeAttachment);
    if (attachments.some(value => !value)) return attachmentError();
    const auth = await backendAuth(request, signal).catch(() => null);
    if (!auth) return error(timedOut ? 504 : 503, timedOut ? "timeout" : "unavailable");
    authForResponse = auth;
    const uploaded = await uploadImages(auth, attachments.filter((value): value is Attachment => Boolean(value)), signal, promptContext?.clientMessageId);
    const conversationId = backendConversationId(request);
    const response = await fetch(`${BACKEND}/chat/stream`, {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: { Authorization: `Bearer ${auth.access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(conversationId ? { conversationId } : {}),
        message: promptContext?.prompt || "",
        ...(uploaded.length ? { imageIds: uploaded.map(file => file.imageId).filter((id): id is string => Boolean(id)) } : {}),
        mode: "general",
        metadata: {
          source: request.headers.get("x-ai-source") || "public-website",
          client: "bluemindwebservice.com",
          ...(promptContext?.clientMessageId ? { clientMessageId: promptContext.clientMessageId } : {}),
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
          if (uploaded.length) emit({ type: "attachments", attachments: uploaded });
          while (!sentDone) {
            const chunk = await reader.read();
            buffer += decoder.decode(chunk.value, { stream: !chunk.done });
            const parsed = sseBlocks(buffer);
            buffer = parsed.rest;
            for (const block of parsed.blocks) {
              const event = parseSseBlock(block);
              if (!event) continue;
              if (event.event === "ready" && event.value.conversation && typeof (event.value.conversation as { conversationId?: unknown }).conversationId === "string") {
                emit({ type: "conversation", conversationId: (event.value.conversation as { conversationId: string }).conversationId });
              }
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
  } catch (caught) {
    if (caught instanceof ProxyAttachmentError) return appendCookies(attachmentError(caught.status), authForResponse?.cookies || []);
    return error(timedOut ? 504 : 503, timedOut ? "timeout" : "unavailable");
  }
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
  const signal = AbortSignal.timeout(15000);
  const auth = await backendAuth(request, signal).catch(() => null);
  if (!auth) return error(503, "unavailable");
  const response = await fetch(`${BACKEND}/chat/conversations${path}`, {
    method: "GET", cache: "no-store", redirect: "error", signal,
    headers: { Authorization: `Bearer ${auth.access}` },
  }).catch(() => null);
  if (!response) return appendCookies(error(503, "unavailable"), auth.cookies);
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    return appendCookies(responseError(response.status, value), auth.cookies);
  }
  const value = await response.json().catch(() => null) as { data?: unknown } | null;
  const data = imageUrlForFrontend(value?.data);
  const payload = path
    ? { conversation: (data as { conversation?: unknown } | null)?.conversation ?? null }
    : { conversations: Array.isArray((data as { items?: unknown[] } | null)?.items)
      ? (data as { items: unknown[] }).items.map(item => ({ ...(item as object), id: (item as { conversationId?: unknown }).conversationId, backendId: (item as { conversationId?: unknown }).conversationId }))
      : [] };
  const result = NextResponse.json(payload, { headers: { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" } });
  return appendCookies(result, auth.cookies);
}

export async function proxyVoiceSession(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (request.method !== "POST") return error(405, "invalid");
  if (!origin || (secure ? !ALLOWED_SITES.has(origin) : origin !== requestOrigin)) return error(403, "invalid");
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return error(415, "invalid");

  const signal = AbortSignal.timeout(15000);
  const auth = await backendAuth(request, signal).catch(() => null);
  if (!auth) return error(503, "unavailable");

  const body = await request.json().catch(() => null) as { locale?: unknown } | null;
  const locale = body?.locale === "ar" || body?.locale === "sv" ? body.locale : "en";
  const response = await fetch(`${BACKEND}/chat/voice/session`, {
    method: "POST", redirect: "error", cache: "no-store", signal,
    headers: { Authorization: `Bearer ${auth.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
  }).catch(() => null);
  if (!response) return appendCookies(error(503, "unavailable"), auth.cookies);
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    return appendCookies(responseError(response.status, value), auth.cookies);
  }
  const value = await response.json().catch(() => null) as { data?: Record<string, unknown> } | null;
  const session = value?.data;
  if (!session || typeof session.token !== "string" || typeof session.expiresAt !== "number") {
    return appendCookies(error(502, "unavailable"), auth.cookies);
  }
  const result = NextResponse.json({
    token: session.token,
    expiresAt: session.expiresAt,
    language: session.language,
    model: session.model,
  }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return appendCookies(result, auth.cookies);
}

export async function proxyImageUpload(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (request.method !== "POST") return error(405, "invalid");
  if (!origin || (secure ? !ALLOWED_SITES.has(origin) : origin !== requestOrigin)) return error(403, "invalid");
  const contentType = request.headers.get("content-type")?.split(";")[0].trim() || "";
  if (!(["image/png", "image/jpeg", "image/webp"] as string[]).includes(contentType)) return attachmentError();
  const signal = AbortSignal.timeout(30000);
  const auth = await backendAuth(request, signal).catch(() => null);
  if (!auth) return error(503, "unavailable");
  const body = await request.arrayBuffer().catch(() => null);
  if (!body || body.byteLength > FILE_LIMITS.fileBytes) return appendCookies(attachmentError(413), auth.cookies);
  const response = await fetch(`${BACKEND}/images/upload-binary`, {
    method: "POST", redirect: "error", cache: "no-store", signal,
    headers: {
      Authorization: `Bearer ${auth.access}`,
      "Content-Type": contentType,
      "X-File-Name": request.headers.get("x-file-name") || "image",
      ...(request.headers.get("x-image-width") ? { "X-Image-Width": request.headers.get("x-image-width")! } : {}),
      ...(request.headers.get("x-image-height") ? { "X-Image-Height": request.headers.get("x-image-height")! } : {}),
    },
    body,
  }).catch(() => null);
  if (!response) return appendCookies(error(503, "unavailable"), auth.cookies);
  if (!response.ok) return appendCookies(attachmentError(response.status === 413 ? 413 : 400), auth.cookies);
  const value = await response.json().catch(() => null) as { data?: { image?: Record<string, unknown> } } | null;
  if (!value?.data?.image) return appendCookies(attachmentError(502), auth.cookies);
  const result = NextResponse.json({ image: publicImageAttachment(value.data.image) }, { headers: { "Cache-Control": "no-store" } });
  return appendCookies(result, auth.cookies);
}

export async function proxyImageFile(request: NextRequest, imageId: string) {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (request.method !== "GET") return error(405, "invalid");
  if (origin && (secure ? !ALLOWED_SITES.has(origin) : origin !== requestOrigin)) return error(403, "invalid");
  if (!/^[0-9a-fA-F]{24}$/.test(imageId)) return error(404, "unavailable");
  const signal = AbortSignal.timeout(15000);
  const auth = await backendAuth(request, signal).catch(() => null);
  if (!auth) return error(503, "unavailable");
  const response = await fetch(`${BACKEND}/images/${imageId}/file`, {
    method: "GET", cache: "no-store", redirect: "error", signal,
    headers: { Authorization: `Bearer ${auth.access}` },
  }).catch(() => null);
  if (!response) return appendCookies(error(503, "unavailable"), auth.cookies);
  if (!response.ok) return appendCookies(error(response.status === 404 ? 404 : 503, "unavailable"), auth.cookies);
  const headers = new Headers({
    "Content-Type": response.headers.get("content-type") || "application/octet-stream",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  const result = new NextResponse(response.body, { status: 200, headers });
  return appendCookies(result, auth.cookies);
}
