"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, BadgeHelp, BriefcaseBusiness, CreditCard, File, Home, ImageIcon, Info, LayoutTemplate, ListChecks, Mail, Menu, MessageCircle, MessageSquare, Mic, MicOff, PanelLeftClose, PanelLeftOpen, Plus, Settings, ShieldCheck, Sparkles, Square, SquarePen, Tags, X } from "lucide-react";
import { BlueMindLogo } from "../../components/blue-mind-logo";
import { AI_LIMITS, boundedContext, type AiErrorCode } from "../lib/ai/contract";
import { ChatRequestError, requestReply } from "../lib/ai/client";
import { AssistantMessage } from "./assistant-message";
import { useChatScroll } from "./use-chat-scroll";
import { useMobileChatMenu } from "./use-mobile-chat-menu";
import { isMobileChatLayout } from "./mobile-chat-layout";
import type { Feedback } from "./message-actions";
import { messageCardText, validateMessageCard, type MessageCardContent } from "../lib/ai/message-card";
import styles from "./chat-workspace.module.css";
import { AttachmentList, ImageViewer } from "./attachments";
import { FILE_LIMITS, documentAccept, imageAccept, readAttachment, wireAttachment, type LocalAttachment } from "../lib/ai/attachments";
import { askAiLandingCopy, attachmentErrorMessage, chatCopy } from "./chat-copy";
import { useLocalization } from "../../components/localization-provider";
import LanguageSelector from "../../components/language-selector";
import SiteMenuOverlay from "../../components/site-menu-overlay";
import { publicNavigationLabels, publicNavigationLinks } from "../../components/public-navigation";
import { chatUiCopy } from "./chat-ui-copy";
import { messageDirection, mixedText } from "./chat-markdown";

type Message = { id: string; text: string; role: "user" | "assistant"; complete: boolean; stopped?: boolean; feedback?: Feedback; card?: MessageCardContent; attachments?: LocalAttachment[] };
type GuidedSource = "what-we-build";
type Conversation = { id: string; title: string; messages: Message[]; backendId?: string; source?: GuidedSource; error?: AiErrorCode; retryMessageId?: string; stopped?: boolean };
type RunningReply = {
  conversationId: string; controller: AbortController; assistantId: string; replaced?: Message;
  timeout?: number; thinkingTimer?: number; networkDone: boolean; visible: string;
};
type VoiceStatus = "idle" | "connecting" | "recording" | "finalizing";
type VoiceSegment = { id: string; text: string; partial: boolean };
type VoiceConnection = {
  epoch: number;
  peer: RTCPeerConnection;
  channel: RTCDataChannel;
  stream: MediaStream;
  audioContext?: AudioContext;
  analyser?: AnalyserNode;
  waveformFrame?: number;
  itemId?: string;
  finalizing: boolean;
  finish?: (ok: boolean) => void;
};

function joinVoiceSegments(base: string, segments: VoiceSegment[]) {
  const transcript = segments.map(segment => segment.text).join("").trim();
  if (!transcript) return base;
  return `${base}${base && !/\s$/.test(base) ? " " : ""}${transcript}`;
}
const TEST_SITE = process.env.NEXT_PUBLIC_TEST_SITE === "true" || (typeof window !== "undefined" && (window.location.hostname.includes("-git-test-") || window.location.hostname.endsWith(".test.bluemindwebservice.com")));
const TEST_STORAGE_KEY = "bluemind-test-ai-conversations";
const SIDEBAR_STORAGE_KEY = "bluemind-ai-sidebar-collapsed";
const chatNavigation = [
  ["/", Home], ["/quote", Tags], ["/care", CreditCard], ["/services", BriefcaseBusiness],
  ["/templates", LayoutTemplate], ["/how-we-work", ListChecks], ["/about", Info],
  ["/contact", Mail], ["/faq", BadgeHelp], ["/security", ShieldCheck],
] as const;
const THINKING_MIN_MS = 2000;
const USER_MESSAGE_FLIGHT_MS = 420;
type UserMessageFlight = {
  id: string;
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  phase: "pending" | "moving";
};
const testWelcomeLines: Record<"en" | "sv" | "ar", string[]> = {
  en: [
    "How can I help you create your website?",
    "Shall we plan your website together?",
    "Let’s organize your ideas and decide what your website needs.",
    "Do you want a website where customers can place orders?",
    "I can help you prepare your website request.",
  ],
  sv: [
    "Hur kan jag hjälpa dig att skapa din webbplats?",
    "Ska vi planera din webbplats tillsammans?",
    "Vi går igenom dina idéer och vad din webbplats behöver.",
    "Vill du ha en webbplats där dina kunder kan beställa?",
    "Jag kan hjälpa dig att förbereda din beställning.",
  ],
  ar: [
    "كيف يمكنني مساعدتك في إنشاء موقعك؟",
    "هل نضع خطة لموقعك معًا؟",
    "لنرتّب أفكارك ونحدّد ما يحتاجه موقعك.",
    "هل تريد موقعًا يستقبل طلبات عملائك؟",
    "يمكنني مساعدتك في تجهيز طلب إنشاء موقعك.",
  ],
};
const guidedWelcome: Record<"en" | "ar" | "sv", string> = {
  en: "What website idea do you have in mind? Tell me about it in your own way. We’ll organize it together, define what you want the website to include, and prepare your request step by step.",
  ar: "شو فكرة الموقع اللي ببالك؟ احكيلي عنها بطريقتك. منرتّبها سوا، ومنحدّد شو بدك يكون بالموقع، ومنجهّز طلبك خطوة بخطوة.",
  sv: "Vilken webbplatsidé har du i åtanke? Berätta om den med dina egna ord. Vi organiserar den tillsammans, bestämmer vad webbplatsen ska innehålla och förbereder din förfrågan steg för steg.",
};
const guidedContext: Record<GuidedSource, string> = {
  "what-we-build": "The visitor opened BlueMind AI from the What We Build section because they want to discuss a special website idea. Help them explain and organize the idea, clarify requirements, and prepare a request for the BlueMind Web Service team. Do not claim that AI builds the website itself. Before any request is sent to the team, let the visitor review and approve it.",
};

function serverConversation(value: unknown): Conversation | null {
  if (!value || typeof value !== "object") return null;
  const source = (value as { source?: unknown }).source === "what-we-build" ? "what-we-build" : undefined;
  const rawMessages = (value as { messages?: unknown }).messages;
  if (!Array.isArray(rawMessages)) return null;
  const messages = rawMessages.flatMap((item, index): Message[] => {
    if (!item || typeof item !== "object") return [];
    const message = item as { id?: unknown; role?: unknown; content?: unknown; text?: unknown; attachments?: unknown; metadata?: unknown; card?: unknown };
    const metadata = message.metadata && typeof message.metadata === "object" ? message.metadata as { inputText?: unknown; attachments?: unknown } : null;
    const contentValue = message.role === "user" && typeof metadata?.inputText === "string" ? metadata.inputText : message.content;
    const content = typeof contentValue === "string" ? contentValue : typeof message.text === "string" ? message.text : null;
    if ((message.role !== "user" && message.role !== "assistant") || content === null) return [];
    const rawAttachments = Array.isArray(message.attachments) ? message.attachments : Array.isArray(metadata?.attachments) ? metadata.attachments : [];
    const attachments = rawAttachments.flatMap((file, fileIndex) => {
      if (!file || typeof file !== "object") return [];
      const value = file as { id?: unknown; name?: unknown; originalName?: unknown; type?: unknown; mimeType?: unknown; data?: unknown; url?: unknown; size?: unknown; sizeBytes?: unknown; width?: unknown; height?: unknown };
      const name = typeof value.name === "string" ? value.name : typeof value.originalName === "string" ? value.originalName : "image";
      const type = typeof value.type === "string" ? value.type : typeof value.mimeType === "string" ? value.mimeType : "";
      const url = typeof value.url === "string" ? value.url : undefined;
      if (!name || !type || (!url && typeof value.data !== "string")) return [];
      return [{
        id: typeof message.id === "string" ? `${message.id}-${fileIndex}` : crypto.randomUUID(),
        name, type, ...(typeof value.data === "string" ? { data: value.data } : {}),
        ...(typeof value.id === "string" ? { imageId: value.id } : {}),
        ...(url ? { url } : {}),
        size: typeof value.size === "number" ? value.size : typeof value.sizeBytes === "number" ? value.sizeBytes : 0,
        ...(typeof value.width === "number" ? { width: value.width } : {}),
        ...(typeof value.height === "number" ? { height: value.height } : {}),
      } as LocalAttachment];
    });
    const card = message.role === "assistant" ? validateMessageCard(message.card) : null;
    return [{ id: typeof message.id === "string" ? message.id : crypto.randomUUID(), role: message.role, text: content, complete: true, ...(attachments.length ? { attachments } : {}), ...(card ? { card } : {}) }];
  });
  if (!messages.length) return null;
  const rawId = (value as { id?: unknown; conversationId?: unknown });
  const id = typeof rawId.id === "string" ? rawId.id : typeof rawId.conversationId === "string" ? rawId.conversationId : "";
  if (!id) return null;
  const backendId = id && /^[0-9a-fA-F]{24}$/.test(id) ? id : undefined;
  return { id, ...(backendId ? { backendId } : {}), title: typeof (value as { title?: unknown }).title === "string" ? (value as { title: string }).title : "Website idea", messages, ...(source ? { source } : {}) };
}

function History({ conversations, activeId, compact = false, onSelect, onNew, accountMode = false, showExplore = false, onNavigate, historyError, onRefresh, mobileNavigation = false }: {
  conversations: Conversation[]; activeId: string | null; compact?: boolean;
  onSelect: (id: string) => void; onNew: () => void; accountMode?: boolean;
  showExplore?: boolean; onNavigate?: () => void;
  historyError?: boolean; onRefresh?: () => void;
  mobileNavigation?: boolean;
}) {
  const { locale, translate } = useLocalization();
  const copy = chatCopy[locale];
  const exploreLabels = publicNavigationLabels[locale];
  function startChat() {
    onNew();
  }
  const newChatButton = <button className={styles.newChat} type="button" onClick={startChat} title={copy.newChat} aria-label={copy.newChat}>
      <SquarePen size={20} aria-hidden="true" /><span hidden={compact}>{copy.newChat}</span>
    </button>;
  return <>
    {!mobileNavigation && newChatButton}
    {accountMode && !compact && <nav className={styles.accountMenuNav} aria-label={copy.accountNavigation}>
      <Link href="/dashboard"><Home size={17} aria-hidden="true" /><span>{copy.home}</span></Link>
      <Link href="/blue-mind-ai" aria-current="page"><Sparkles size={17} aria-hidden="true" /><span>BlueMind AI</span></Link>
      <Link href="/notifications"><MessageCircle size={17} aria-hidden="true" /><span>{copy.messages}</span></Link>
      <Link href="/account"><Settings size={17} aria-hidden="true" /><span>{copy.account}</span></Link>
    </nav>}
    <div className={styles.historySections} data-public-history={showExplore || undefined}>
    {!mobileNavigation && <nav className={styles.history} aria-label={copy.conversations}>
      {!compact && <p className={styles.historyLabel}>{copy.conversations}</p>}
      {conversations.map(conversation => <button key={conversation.id} type="button" className={styles.historyItem}
        aria-current={activeId === conversation.id ? "page" : undefined} aria-label={conversation.title} title={conversation.title}
        onClick={() => onSelect(conversation.id)}>
        <MessageSquare size={18} aria-hidden="true" /><span hidden={compact} dir="auto">{conversation.title}</span>
      </button>)}
    </nav>}
    {!mobileNavigation && historyError && <div className={styles.historyStatus} role="status">{!compact && chatUiCopy[locale].historyError} <button type="button" title={chatUiCopy[locale].historyError} onClick={onRefresh}>{copy.retry}</button></div>}
    {showExplore && <nav className={styles.exploreNav} aria-label={copy.exploreTitle}>
      {!compact && <p className={styles.exploreLabel}>{copy.exploreTitle}</p>}
      {chatNavigation.map(([href, Icon]) => {
        const index = publicNavigationLinks.findIndex(([path]) => path === href);
        const label = href === "/templates" ? translate("Website Concepts") : exploreLabels[index];
        return <Link key={href} className={styles.exploreItem} href={href} title={label} aria-label={label} onClick={onNavigate}>
          <Icon size={18} aria-hidden="true" /><span hidden={compact}>{label}</span>
        </Link>;
      })}
    </nav>}
    {mobileNavigation && newChatButton}
    </div>
  </>;
}

export default function ChatWorkspace({ available, embedded = false, account = false, accountFullScreen = false, ambientPage = false }: { available: boolean; embedded?: boolean; account?: boolean; accountFullScreen?: boolean; ambientPage?: boolean }) {
  const { locale } = useLocalization();
  const copy = chatCopy[locale];
  const ui = chatUiCopy[locale];
  const publicAskAi = ambientPage && !account && !accountFullScreen;
  const landingCopy = publicAskAi ? askAiLandingCopy[locale] : copy;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [testStorageReady, setTestStorageReady] = useState(!TEST_SITE);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [composerFocused, setComposerFocused] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [uiReady, setUiReady] = useState(false);
  const [mobileLayout, setMobileLayout] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const loadController = useRef<AbortController | null>(null);
  const historyController = useRef<AbortController | null>(null);
  const initialHistory = useRef<Promise<void> | null>(null);
  const navigationEpoch = useRef(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [welcomeIndex, setWelcomeIndex] = useState(0);
  const [files, setFiles] = useState<LocalAttachment[]>([]);
  const [fileError, setFileError] = useState("");
  const [composerError, setComposerError] = useState("");
  const [preparing, setPreparing] = useState<number | null>(null);
  const [viewing, setViewing] = useState<LocalAttachment | null>(null);
  const fileRead = useRef<AbortController | null>(null);
  const imagePicker = useRef<HTMLInputElement>(null);
  const documentPicker = useRef<HTMLInputElement>(null);
  const voiceBase = useRef("");
  const voiceLastDraft = useRef("");
  const voiceSegmentsRef = useRef<VoiceSegment[]>([]);
  const voiceConnection = useRef<VoiceConnection | null>(null);
  const voiceEpoch = useRef(0);
  const voiceStopRequested = useRef(false);
  const voiceSendLock = useRef(false);
  const voiceFinalPromise = useRef<Promise<boolean> | null>(null);
  const voiceFinalizeTimer = useRef<number | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [voiceSegments, setVoiceSegments] = useState<VoiceSegment[]>([]);
  const [voiceLevels, setVoiceLevels] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [voiceCanResume, setVoiceCanResume] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [animatedId, setAnimatedId] = useState<string | null>(null);
  const [thinkingReply, setThinkingReply] = useState<{ id: string; replacedId?: string; ready: boolean } | null>(null);
  const [userMessageFlight, setUserMessageFlight] = useState<UserMessageFlight | null>(null);
  const request = useRef<RunningReply | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const composer = useRef<HTMLFormElement>(null);
  const draftAttachmentPreview = useRef<HTMLDivElement>(null);
  const userMessageNodes = useRef(new Map<string, HTMLElement>());
  const userMessageFlightFrame = useRef<number | null>(null);
  const userMessageFlightTimer = useRef<number | null>(null);
  const sourceFromQuery = useRef<GuidedSource | null>(null);
  const mobileMenu = useMobileChatMenu(publicAskAi && !TEST_SITE, root, "left", isMobileChatLayout);
  useLayoutEffect(() => {
    if (!publicAskAi || !mobileLayout || !mobileMenu.active) return;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!theme) return;
    const previous = theme.content;
    const surface = getComputedStyle(document.documentElement).getPropertyValue("--chat-menu-surface").trim();
    theme.content = surface;
    return () => {
      // Do not overwrite a different route's theme during navigation.
      if (theme.content === surface) theme.content = previous;
    };
  }, [publicAskAi, mobileLayout, mobileMenu.active]);
  const { viewport: history, content: messageList, followBottom, followIfPinned, showLatest } = useChatScroll(activeId, mobileMenu.active);
  const drawer = useRef<HTMLDialogElement>(null);
  const drawerCloseTimer = useRef<number | null>(null);
  const attachmentArea = useRef<HTMLDivElement>(null);
  const attachmentTrigger = useRef<HTMLButtonElement>(null);
  const attachmentMenu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const closeSiteMenu = useCallback(() => setSiteMenuOpen(false), []);

  useLayoutEffect(() => {
    try { setCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true"); } catch { /* Optional display preference. */ }
    const updateLayout = () => setMobileLayout(publicAskAi && isMobileChatLayout());
    updateLayout();
    setUiReady(true);
    window.addEventListener("resize", updateLayout);
    const pointer = matchMedia("(pointer: coarse)");
    pointer.addEventListener("change", updateLayout);
    return () => { window.removeEventListener("resize", updateLayout); pointer.removeEventListener("change", updateLayout); };
  }, [publicAskAi]);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* Optional display preference. */ }
  }

  const refreshHistory = useCallback(async () => {
    if (TEST_SITE) return;
    historyController.current?.abort();
    const controller = new AbortController();
    historyController.current = controller;
    let timedOut = false;
    const timeout = window.setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
    try {
      const response = await fetch("/api/ai/conversations", { credentials: "same-origin", cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("history");
      const value = await response.json();
      if (!Array.isArray(value.conversations)) throw new Error("history");
      const loaded: Conversation[] = value.conversations.flatMap((item: { id?: unknown; title?: unknown; backendId?: unknown }) => {
        if (!item || typeof item.id !== "string" || typeof item.title !== "string") return [];
        return [{ id: item.id, backendId: typeof item.backendId === "string" ? item.backendId : item.id, title: item.title, messages: [] }];
      });
      if (controller.signal.aborted) return;
      setConversations(current => {
        const known = new Set(current.map(item => item.backendId || item.id));
        return [...current, ...loaded.filter(item => !known.has(item.backendId || item.id))];
      });
      setHistoryError(false);
    } catch { if (historyController.current === controller && (!controller.signal.aborted || timedOut)) setHistoryError(true); }
    finally { window.clearTimeout(timeout); }
  }, []);

  const loadConversation = useCallback(async (id: string, backendId = id) => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    setActiveId(id); setRestoring(true); setLoadError(false);
    try {
      const response = await fetch(`/api/ai/conversations/${encodeURIComponent(backendId)}`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("conversation");
      const loaded = serverConversation((await response.json()).conversation);
      if (!loaded) throw new Error("conversation");
      if (controller.signal.aborted) return;
      setConversations(current => {
        const next = { ...loaded, id, backendId: loaded.backendId || backendId };
        return current.some(item => item.id === id) ? current.map(item => item.id === id ? next : item) : [next, ...current];
      });
    } catch { if (!controller.signal.aborted) setLoadError(true); }
    finally { if (!controller.signal.aborted) setRestoring(false); }
  }, []);

  function clearUserMessageFlight() {
    if (userMessageFlightFrame.current !== null) {
      window.cancelAnimationFrame(userMessageFlightFrame.current);
      userMessageFlightFrame.current = null;
    }
    if (userMessageFlightTimer.current !== null) {
      window.clearTimeout(userMessageFlightTimer.current);
      userMessageFlightTimer.current = null;
    }
    setUserMessageFlight(null);
  }

  useEffect(() => () => {
    if (userMessageFlightFrame.current !== null) window.cancelAnimationFrame(userMessageFlightFrame.current);
    if (userMessageFlightTimer.current !== null) window.clearTimeout(userMessageFlightTimer.current);
  }, []);

  function voiceMessage(key: "connecting" | "recording" | "finalizing" | "noDevice" | "unavailable" | "offline" | "service" | "noSpeech" | "clear" | "resume") {
    const messages = {
      connecting: copy.voiceConnecting,
      recording: copy.voiceRecording,
      finalizing: copy.voiceFinalizing,
      noDevice: copy.voiceNoDevice,
      unavailable: copy.voiceUnavailable,
      offline: copy.voiceOffline,
      service: copy.voiceService,
      noSpeech: copy.voiceNoSpeech,
      clear: copy.clearDictation,
      resume: copy.resumeDictation,
    };
    return messages[key] || copy.listening;
  }

  function clearVoiceTimer() {
    if (voiceFinalizeTimer.current !== null) {
      window.clearTimeout(voiceFinalizeTimer.current);
      voiceFinalizeTimer.current = null;
    }
  }

  function stopVoiceResources(connection: VoiceConnection | null) {
    if (!connection) return;
    if (connection.waveformFrame !== undefined) window.cancelAnimationFrame(connection.waveformFrame);
    connection.stream.getTracks().forEach(track => track.stop());
    connection.audioContext?.close().catch(() => {});
    try { connection.peer.close(); } catch { /* The peer may already be closed. */ }
    setVoiceLevels([0, 0, 0, 0, 0, 0, 0]);
  }

  function finishVoiceSession(ok: boolean) {
    clearVoiceTimer();
    const connection = voiceConnection.current;
    voiceConnection.current = null;
    const nextDraft = joinVoiceSegments(voiceBase.current, voiceSegmentsRef.current);
    voiceBase.current = nextDraft;
    voiceLastDraft.current = nextDraft;
    voiceSegmentsRef.current = [];
    setVoiceSegments([]);
    setDraft(nextDraft);
    setVoiceStatus("idle");
    setVoiceCanResume(Boolean(nextDraft.trim()));
    stopVoiceResources(connection);
    const finish = connection?.finish;
    if (connection) connection.finish = undefined;
    voiceFinalPromise.current = null;
    finish?.(ok);
  }

  function voiceErrorMessage(error: unknown) {
    if (!navigator.onLine) return voiceMessage("offline");
    if (error instanceof DOMException) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") return copy.voiceDenied;
      if (error.name === "NotFoundError") return voiceMessage("noDevice");
      if (error.name === "NotReadableError" || error.name === "AbortError") return voiceMessage("unavailable");
    }
    if (error instanceof Error && error.message === "no-device") return voiceMessage("noDevice");
    if (error instanceof Error && error.message === "offline") return voiceMessage("offline");
    if (error instanceof Error && error.message === "service") return voiceMessage("service");
    return voiceMessage("service");
  }

  function updateVoiceSegment(id: string, text: string, partial: boolean) {
    if (!id || !text) return;
    const current = voiceSegmentsRef.current;
    const index = current.findIndex(segment => segment.id === id);
    const next = [...current];
    if (index < 0) next.push({ id, text, partial });
    else next[index] = { ...next[index], text, partial };
    voiceSegmentsRef.current = next;
    setVoiceSegments(next);
    const nextDraft = joinVoiceSegments(voiceBase.current, next);
    voiceLastDraft.current = nextDraft;
    setDraft(nextDraft);
  }

  function startWaveform(connection: VoiceConnection) {
    if (!connection.analyser) return;
    const values = new Uint8Array(connection.analyser.fftSize);
    const tick = () => {
      if (voiceConnection.current !== connection || !connection.analyser) return;
      connection.analyser.getByteTimeDomainData(values);
      const rms = Math.sqrt(values.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / values.length);
      const level = Math.min(1, Math.max(0, rms * 3.2));
      const next = Array.from({ length: 7 }, (_, index) => Math.min(1, level * (0.62 + ((index % 3) * 0.16))));
      setVoiceLevels(next);
      connection.waveformFrame = window.requestAnimationFrame(tick);
    };
    connection.waveformFrame = window.requestAnimationFrame(tick);
  }

  function commitVoiceAudio(connection: VoiceConnection) {
    if (!connection.finalizing) {
      connection.finalizing = true;
      setVoiceStatus("finalizing");
      connection.stream.getTracks().forEach(track => track.stop());
      if (connection.waveformFrame !== undefined) window.cancelAnimationFrame(connection.waveformFrame);
      setVoiceLevels([0, 0, 0, 0, 0, 0, 0]);
    }
    if (connection.channel.readyState !== "open") {
      finishVoiceSession(false);
      setVoiceError(voiceMessage("service"));
      return;
    }
    try {
      connection.channel.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
    } catch {
      finishVoiceSession(false);
      setVoiceError(voiceMessage("service"));
      return;
    }
    clearVoiceTimer();
    voiceFinalizeTimer.current = window.setTimeout(() => {
      finishVoiceSession(false);
      setVoiceError(voiceMessage("service"));
    }, 7000);
  }

  function stopDictation() {
    if (voiceFinalPromise.current) return voiceFinalPromise.current;
    const connection = voiceConnection.current;
    voiceStopRequested.current = true;
    if (!connection) {
      setVoiceStatus("finalizing");
      return Promise.resolve(false);
    }
    const promise = new Promise<boolean>(resolve => { connection.finish = resolve; });
    voiceFinalPromise.current = promise;
    commitVoiceAudio(connection);
    return promise;
  }

  function cancelDictation() {
    voiceEpoch.current += 1;
    voiceStopRequested.current = false;
    clearVoiceTimer();
    const base = voiceBase.current;
    const connection = voiceConnection.current;
    voiceConnection.current = null;
    stopVoiceResources(connection);
    voiceFinalPromise.current = null;
    voiceSegmentsRef.current = [];
    setVoiceSegments([]);
    setVoiceStatus("idle");
    setVoiceCanResume(Boolean(base.trim()));
    setVoiceError("");
    setDraft(base);
    voiceLastDraft.current = base;
  }

  function clearDictationText() {
    if (voiceStatus !== "idle") cancelDictation();
    voiceEpoch.current += 1;
    voiceBase.current = "";
    voiceLastDraft.current = "";
    voiceSegmentsRef.current = [];
    setVoiceSegments([]);
    setVoiceCanResume(false);
    setDraft("");
    setVoiceError("");
    setComposerError("");
    input.current?.focus();
  }

  async function startDictation() {
    if (voiceConnection.current || voiceStatus === "connecting" || voiceStatus === "finalizing") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setVoiceError(copy.voiceUnsupported);
      return;
    }
    const epoch = ++voiceEpoch.current;
    voiceStopRequested.current = false;
    voiceBase.current = draft;
    voiceLastDraft.current = draft;
    voiceSegmentsRef.current = [];
    setVoiceSegments([]);
    setVoiceError("");
    setVoiceCanResume(true);
    setVoiceStatus("connecting");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await initialHistory.current;
      if (epoch !== voiceEpoch.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const response = await fetch("/api/ai/voice/session", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale })
      });
      if (!response.ok) {
        const value = await response.json().catch(() => null) as { code?: string } | null;
        throw new Error(value?.code === "rate" ? "service" : "service");
      }
      const session = await response.json() as { token?: string };
      if (!session.token) throw new Error("service");
      const peer = new RTCPeerConnection();
      const channel = peer.createDataChannel("oai-events");
      const connection: VoiceConnection = { epoch, peer, channel, stream, finalizing: false };
      voiceConnection.current = connection;
      clearVoiceTimer();
      voiceFinalizeTimer.current = window.setTimeout(() => {
        if (voiceConnection.current !== connection) return;
        finishVoiceSession(false);
        setVoiceError(voiceMessage("service"));
      }, 15000);
      const audioContext = new AudioContext();
      await audioContext.resume().catch(() => {});
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      connection.audioContext = audioContext;
      connection.analyser = analyser;
      peer.addTrack(stream.getAudioTracks()[0], stream);
      channel.onmessage = event => {
        if (voiceConnection.current !== connection || connection.epoch !== voiceEpoch.current) return;
        let value: { type?: string; item_id?: string; delta?: string; transcript?: string; error?: { code?: string; message?: string } };
        try { value = JSON.parse(event.data as string); } catch { return; }
        if (value.type === "conversation.item.input_audio_transcription.delta" && value.item_id && typeof value.delta === "string") {
          updateVoiceSegment(value.item_id, `${voiceSegmentsRef.current.find(segment => segment.id === value.item_id)?.text || ""}${value.delta}`, true);
        } else if (value.type === "conversation.item.input_audio_transcription.completed" && value.item_id && typeof value.transcript === "string") {
          updateVoiceSegment(value.item_id, value.transcript, false);
          if (connection.finalizing) finishVoiceSession(true);
        } else if (value.type === "conversation.item.input_audio_transcription.failed" || value.type === "error") {
          const errorCode = value.error?.code || "";
          finishVoiceSession(false);
          setVoiceError(/empty|no[_-]?speech/i.test(errorCode) ? voiceMessage("noSpeech") : voiceMessage("service"));
        } else if (value.type === "input_audio_buffer.committed") {
          connection.itemId = value.item_id;
        }
      };
      channel.onopen = () => {
        if (voiceConnection.current !== connection) return;
        clearVoiceTimer();
        if (voiceStopRequested.current) commitVoiceAudio(connection);
        else { setVoiceStatus("recording"); startWaveform(connection); }
      };
      peer.onconnectionstatechange = () => {
        if (voiceConnection.current !== connection) return;
        if (["failed", "disconnected", "closed"].includes(peer.connectionState) && !connection.finalizing) {
          finishVoiceSession(false);
          setVoiceError(voiceMessage("service"));
        }
      };
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const answer = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST", headers: { Authorization: `Bearer ${session.token}`, "Content-Type": "application/sdp" }, body: offer.sdp
      });
      if (!answer.ok) throw new Error("service");
      await peer.setRemoteDescription({ type: "answer", sdp: await answer.text() });
    } catch (error) {
      clearVoiceTimer();
      if (voiceConnection.current?.epoch === epoch) {
        const connection = voiceConnection.current;
        voiceConnection.current = null;
        stopVoiceResources(connection);
      } else stream?.getTracks().forEach(track => track.stop());
      setVoiceStatus("idle");
      setVoiceError(voiceErrorMessage(error));
    }
  }

  function toggleDictation() {
    if (voiceStatus === "recording" || voiceStatus === "connecting") void stopDictation();
    else if (voiceStatus === "finalizing") return;
    else void startDictation();
  }

  useEffect(() => {
    if (!TEST_SITE) return;
    try {
      const value = JSON.parse(window.localStorage.getItem(TEST_STORAGE_KEY) || "[]");
      if (Array.isArray(value)) setConversations(value.flatMap(item => {
        const conversation = serverConversation(item);
        return conversation ? [conversation] : [];
      }));
    } catch { /* A blocked local storage should not prevent the test chat from opening. */ }
    setTestStorageReady(true);
  }, []);

  useEffect(() => {
    if (!TEST_SITE || !testStorageReady) return;
    try { window.localStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(conversations)); } catch { /* Storage is optional in private browsing. */ }
  }, [conversations, testStorageReady]);

  function clearDrawerCloseTimer() {
    if (drawerCloseTimer.current !== null) {
      window.clearTimeout(drawerCloseTimer.current);
      drawerCloseTimer.current = null;
    }
  }

  function openDrawer() {
    if (publicAskAi) { mobileMenu.open(); return; }
    clearDrawerCloseTimer();
    setDrawerClosing(false);
    if (drawer.current && !drawer.current.open) {
      // The account drawer stays non-modal so the composer remains usable while it is open.
      if (accountFullScreen) drawer.current.show();
      else drawer.current.showModal();
    }
    setDrawerOpen(true);
  }

  function closeDrawer() {
    if (publicAskAi) { mobileMenu.close(); return; }
    clearDrawerCloseTimer();
    if (!accountFullScreen) {
      drawer.current?.close();
      setDrawerOpen(false);
      return;
    }
    const node = drawer.current;
    if (!node?.open) {
      setDrawerOpen(false);
      setDrawerClosing(false);
      return;
    }
    setDrawerOpen(false);
    setDrawerClosing(true);
    drawerCloseTimer.current = window.setTimeout(() => {
      if (drawer.current === node && node.open) node.close();
      setDrawerClosing(false);
      drawerCloseTimer.current = null;
    }, 280);
  }

  function syncConversationUrl(id: string | null) {
    const params = new URLSearchParams(window.location.search);
    if (id) params.set("conversation", id);
    else params.delete("conversation");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }

  useEffect(() => {
    try { setDraft(sessionStorage.getItem("bluemind-ai-draft") || ""); } catch {}
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!accountFullScreen || !drawer.current) return;
    if (!drawer.current.open) drawer.current.show();
    setDrawerClosing(false);
    setDrawerOpen(true);
  }, [accountFullScreen]);

  useEffect(() => {
    if (!draftReady) return;
    try {
      if (draft) sessionStorage.setItem("bluemind-ai-draft", draft);
      else sessionStorage.removeItem("bluemind-ai-draft");
    } catch {}
  }, [draft, draftReady]);

  useEffect(() => {
    if (!TEST_SITE) return;
    setWelcomeIndex(0);
    const timer = window.setInterval(() => {
      setWelcomeIndex(index => (index + 1) % testWelcomeLines[locale].length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [locale]);

  const active = conversations.find(conversation => conversation.id === activeId);
  const messages = active?.messages ?? [];
  const hasMessages = messages.length > 0;
  const pending = pendingId === activeId && pendingId !== null;
  const incoming = messages.find(message => message.id === animatedId);
  const thinking = thinkingReply?.id === animatedId && (pending || incoming?.complete === true);
  const contentArrived = Boolean(incoming?.text || incoming?.card);
  const thinkingTarget = thinking ? incoming?.id ?? thinkingReply?.replacedId ?? animatedId : null;
  // Keep the waiting placeholder in the same keyed slot when the first chunk arrives.
  const visibleMessages: Message[] = thinking && thinkingTarget && !messages.some(message => message.id === thinkingTarget)
    ? [...messages, { id: thinkingTarget, role: "assistant", text: "", complete: false }] : messages;

  useLayoutEffect(() => {
    const flight = userMessageFlight;
    if (!flight || flight.phase !== "pending") return;
    if (publicAskAi && isMobileChatLayout()) followIfPinned();
    else followBottom();
    const node = userMessageNodes.current.get(flight.id);
    if (!node) return;
    const target = node.getBoundingClientRect();
    setUserMessageFlight(current => current?.id === flight.id ? {
      ...current,
      targetX: target.left,
      targetY: target.top,
      width: target.width,
      height: target.height,
    } : current);
    userMessageFlightFrame.current = window.requestAnimationFrame(() => {
      userMessageFlightFrame.current = null;
      setUserMessageFlight(current => current?.id === flight.id ? { ...current, phase: "moving" } : current);
      userMessageFlightTimer.current = window.setTimeout(() => {
        userMessageFlightTimer.current = null;
        setUserMessageFlight(current => current?.id === flight.id ? null : current);
      }, USER_MESSAGE_FLIGHT_MS);
    });
    return () => {
      if (userMessageFlightFrame.current !== null) {
        window.cancelAnimationFrame(userMessageFlightFrame.current);
        userMessageFlightFrame.current = null;
      }
    };
  }, [followBottom, followIfPinned, publicAskAi, userMessageFlight?.id]);

  const actionHandlers = useRef({ regenerate, setFeedback, saveCard });
  useLayoutEffect(() => { actionHandlers.current = { regenerate, setFeedback, saveCard }; });
  const onRegenerate = useCallback((id: string) => actionHandlers.current.regenerate(id), []);
  const onFeedback = useCallback((id: string, feedback: Feedback) => actionHandlers.current.setFeedback(id, feedback), []);
  const onSaveCard = useCallback((id: string, card: MessageCardContent) => actionHandlers.current.saveCard(id, card), []);
  const onPresented = useCallback((id: string, visible: string, finished: boolean) => {
    const running = request.current;
    if (!running || running.assistantId !== id || running.controller.signal.aborted) return;
    // Track committed text, not buffered chunks or a scheduled typing frame.
    running.visible = visible;
    if (finished && running.networkDone) {
      request.current = null;
      window.clearTimeout(running.thinkingTimer);
      setPendingId(null);
    }
  }, []);

  function registerUserMessage(id: string, node: HTMLElement | null) {
    if (node) userMessageNodes.current.set(id, node);
    else userMessageNodes.current.delete(id);
  }

  function userMessageBody(message: Message) {
    return <>
      {message.attachments?.length ? <AttachmentList files={message.attachments} onOpen={setViewing} /> : null}
      {message.text && <div className={styles.messageText} dir={messageDirection(message.text)}><p>{mixedText(message.text)}</p></div>}
    </>;
  }

  function renderUserMessage(message: Message) {
    const isFlightTarget = userMessageFlight?.id === message.id;
    return <article key={message.id} ref={node => registerUserMessage(message.id, node)} className={styles.message}
      data-attachments={Boolean(message.attachments?.length)} data-flight-placeholder={isFlightTarget || undefined}
      aria-label={copy.yourMessage}>
      {userMessageBody(message)}
    </article>;
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const persistedId = params.get("conversation");
    let active = true;
    const epoch = navigationEpoch.current;
    // Load the list even for a deep link. Sequence the initial requests so a new
    // visitor identity cookie is established before requesting its conversation.
    initialHistory.current = refreshHistory();
    void initialHistory.current.then(() => { if (active && persistedId && !TEST_SITE && navigationEpoch.current === epoch) void loadConversation(persistedId); });
    if (persistedId) {
      setActiveId(persistedId);
      if (TEST_SITE) setRestoring(false);
      return () => { active = false; loadController.current?.abort(); historyController.current?.abort(); };
    }
    setRestoring(false);
    if (params.get("continue") === "1") {
      try {
        const stored = sessionStorage.getItem("bluemind-ai-demo-transfer");
        const value = stored ? JSON.parse(stored) : null;
        if (value?.source === "what-we-build" && Array.isArray(value.messages) && value.messages.length) {
          const transferred = (value.messages as unknown[]).filter((message: unknown): message is Message => Boolean(message && typeof message === "object"
            && ((message as Message).role === "user" || (message as Message).role === "assistant") && typeof (message as Message).text === "string"))
            .map((message: Message) => ({ ...message, id: crypto.randomUUID(), complete: true }));
          if (transferred.length) {
            const id = crypto.randomUUID();
            setConversations([{ id, title: transferred.find(message => message.role === "user")?.text.slice(0, 80) || "Website idea", source: "what-we-build", messages: transferred }]);
            setActiveId(id);
            sessionStorage.removeItem("bluemind-ai-demo-transfer");
            return;
          }
        }
      } catch { sessionStorage.removeItem("bluemind-ai-demo-transfer"); }
    }
    if (params.get("source") !== "what-we-build" || params.get("new") !== "1") return;
    const language = document.documentElement.lang.split("-")[0];
    const locale = language === "ar" || language === "sv" ? language : "en";
    const id = crypto.randomUUID();
    sourceFromQuery.current = "what-we-build";
    setConversations([{ id, title: locale === "ar" ? "فكرة موقع جديدة" : locale === "sv" ? "Ny webbplatsidé" : "New website idea", source: "what-we-build", messages: [{
      id: crypto.randomUUID(), role: "assistant", text: guidedWelcome[locale], complete: true,
    }] }]);
    setActiveId(id);
  }, []);

  useEffect(() => {
    if (!thinking || !contentArrived || !thinkingReply?.ready) return;
    setThinkingReply(current => current?.id === animatedId ? null : current);
  }, [thinking, contentArrived, animatedId, thinkingReply?.ready]);

  useEffect(() => () => {
    const running = request.current;
    request.current = null;
    window.clearTimeout(running?.timeout);
    window.clearTimeout(running?.thinkingTimer);
    running?.controller.abort();
    fileRead.current?.abort();
    loadController.current?.abort();
    historyController.current?.abort();
    voiceEpoch.current += 1;
    clearVoiceTimer();
    stopVoiceResources(voiceConnection.current);
    voiceConnection.current = null;
    clearDrawerCloseTimer();
  }, []);

  useEffect(() => {
    if (embedded) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    // Keep the composer inside the visible viewport when a mobile keyboard opens.
    const resize = () => {
      if (!root.current || viewport.scale !== 1) return;
      const top = account ? Math.max(0, root.current.getBoundingClientRect().top) : 0;
      const mobile = publicAskAi && isMobileChatLayout();
      root.current.style.setProperty("--chat-height", `${Math.max(mobile ? 0 : 320, viewport.height - top)}px`);
      if (!account) root.current.style.setProperty("--chat-top", `${viewport.offsetTop}px`);
      root.current.dataset.keyboard = String(mobile && Math.max(innerHeight, document.documentElement.clientHeight) - viewport.height > 120);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [embedded, account, publicAskAi]);

  const resizeInput = useCallback(() => {
    if (!input.current) return;
    const scrollTop = input.current.scrollTop;
    const caretAtEnd = publicAskAi && isMobileChatLayout() && document.activeElement === input.current
      && input.current.selectionStart === input.current.value.length && input.current.selectionEnd === input.current.value.length;
    input.current.style.height = "0px";
    input.current.style.height = `${Math.min(input.current.scrollHeight, parseFloat(getComputedStyle(input.current).maxHeight) || 180)}px`;
    // WebKit does not always reveal the final line after a keyboard resize.
    input.current.scrollTop = caretAtEnd ? input.current.scrollHeight : scrollTop;
  }, [publicAskAi]);

  useLayoutEffect(resizeInput, [draft, composerFocused, resizeInput]);

  useEffect(() => {
    if (!root.current || !publicAskAi) return;
    // Width changes and the visible keyboard viewport also change the text limit.
    const observer = new ResizeObserver(resizeInput);
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [publicAskAi, resizeInput]);

  useEffect(() => {
    const closeOnDesktop = () => {
      const mobile = publicAskAi ? isMobileChatLayout() : innerWidth < 768;
      if (!mobile && !accountFullScreen) closeDrawer();
    };
    window.addEventListener("resize", closeOnDesktop);
    return () => window.removeEventListener("resize", closeOnDesktop);
  }, [accountFullScreen, publicAskAi]);

  useEffect(() => {
    if (!attachmentsOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!attachmentArea.current?.contains(event.target as Node)) setAttachmentsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setAttachmentsOpen(false); attachmentTrigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [attachmentsOpen]);

  function chooseConversation(id: string | null) {
    navigationEpoch.current += 1;
    cancelDictation();
    clearUserMessageFlight();
    loadController.current?.abort();
    setRestoring(false); setLoadError(false);
    stopReply();
    const selected = conversations.find(conversation => conversation.id === id);
    if (id && selected && !selected.messages.length) {
      fileRead.current?.abort(); fileRead.current = null;
      setFiles([]); setFileError(""); setPreparing(null); setViewing(null);
      setAnimatedId(null); setThinkingReply(null); setDraft(""); setAttachmentsOpen(false); if (!accountFullScreen) closeDrawer();
      syncConversationUrl(selected.backendId || id);
      void loadConversation(id, selected.backendId || id);
      return;
    }
    fileRead.current?.abort(); fileRead.current = null;
    setFiles([]); setFileError(""); setPreparing(null); setViewing(null);
    setAnimatedId(null);
    setThinkingReply(null);
    setActiveId(id);
    syncConversationUrl(selected?.backendId || (TEST_SITE ? id : null));
    if (id === null) sourceFromQuery.current = null;
    setDraft("");
    setAttachmentsOpen(false);
    if (!accountFullScreen) closeDrawer();
  }

  function restoreReply(conversation: Conversation, running: RunningReply, error: AiErrorCode): Conversation {
    return { ...freezeReply(conversation, running, true), error, retryMessageId: running.replaced?.id };
  }

  function freezeReply(conversation: Conversation, running: RunningReply, restoreReplaced = false): Conversation {
    return { ...conversation, error: undefined, retryMessageId: undefined,
      messages: conversation.messages.flatMap(message => {
        if (message.id !== running.assistantId) return [message];
        if (running.replaced && (restoreReplaced || !running.visible)) return [running.replaced];
        return running.visible ? [{ ...message, text: running.visible, card: undefined, stopped: true, complete: false }] : [];
      }) };
  }

  function stopReply() {
    const running = request.current;
    if (!running) return;
    // Invalidate first: late chunks/finalizers must not affect this or the next request.
    request.current = null;
    window.clearTimeout(running.timeout);
    window.clearTimeout(running.thinkingTimer);
    running.controller.abort();
    setPendingId(null);
    setAnimatedId(null);
    setThinkingReply(null);
    setConversations(current => current.map(conversation => conversation.id === running.conversationId
      ? { ...freezeReply(conversation, running), stopped: true } : conversation));
  }

  async function reply(id: string, conversationMessages: Message[], replaced?: Message, source?: GuidedSource) {
    if (request.current) return;
    const assistantId = crypto.randomUUID();
    const running: RunningReply = { conversationId: id, controller: new AbortController(), assistantId, replaced, networkDone: false, visible: "" };
    request.current = running;
    setPendingId(id);
    setAnimatedId(assistantId);
    setThinkingReply({ id: assistantId, replacedId: replaced?.id, ready: false });
    running.thinkingTimer = window.setTimeout(() => {
      if (request.current === running && !running.controller.signal.aborted) {
        setThinkingReply(current => current?.id === assistantId ? { ...current, ready: true } : current);
      }
    }, THINKING_MIN_MS);
    running.timeout = window.setTimeout(() => running.controller.abort(), 65000);
    setConversations(current => current.map(conversation => conversation.id === id ? { ...conversation, error: undefined, retryMessageId: undefined, stopped: false } : conversation));
    try {
      // The history request establishes guest cookies. Do not race a second
      // identity request when a visitor sends immediately after opening chat.
      await initialHistory.current;
      if (request.current !== running || running.controller.signal.aborted) return;
      const turns = conversationMessages.filter(message => message.complete || (message.stopped && message.text.trim())).map(message => ({ id: message.id, role: message.role,
        content: message.card ? [message.text, messageCardText(message.card)].filter(Boolean).join("\n\n") : message.text,
        ...(message.attachments?.length ? { attachments: message.attachments.map(wireAttachment) } : {}) }));
      while (turns[0]?.role === "assistant") turns.shift();
      const activeSource = source ?? conversations.find(conversation => conversation.id === id)?.source;
      const firstUser = turns.findIndex(turn => turn.role === "user");
      if (activeSource && firstUser >= 0) turns[firstUser] = {
        ...turns[firstUser],
        content: `[BlueMind conversation context]\n${guidedContext[activeSource]}\n\nVisitor message:\n${turns[firstUser].content}`,
      };
      const context = boundedContext(turns);
      if (turns.some(turn => turn.attachments?.length && !context.includes(turn))) throw new ChatRequestError("attachment_context");
      const backendId = conversations.find(conversation => conversation.id === id)?.backendId;
      const lastUserId = conversationMessages.findLast(message => message.role === "user")?.id;
      await requestReply(context, running.controller.signal, delta => {
        if (request.current !== running || running.controller.signal.aborted) return;
        setConversations(current => current.map(conversation => {
          if (conversation.id !== id) return conversation;
          const exists = conversation.messages.some(message => message.id === assistantId);
          const next: Message = { id: assistantId, role: "assistant", text: delta, complete: false };
          return { ...conversation, messages: exists
            ? conversation.messages.map(message => message.id === assistantId ? { ...message, text: message.text + delta } : message)
            : replaced ? conversation.messages.map(message => message.id === replaced.id ? next : message)
            : [...conversation.messages, next] };
        }));
      }, card => {
        if (request.current !== running || running.controller.signal.aborted) return;
        setConversations(current => current.map(conversation => {
          if (conversation.id !== id) return conversation;
          const exists = conversation.messages.some(message => message.id === assistantId);
          const next: Message = { id: assistantId, role: "assistant", text: "", card, complete: false };
          return { ...conversation, messages: exists
            ? conversation.messages.map(message => message.id === assistantId ? { ...message, card } : message)
            : replaced ? conversation.messages.map(message => message.id === replaced.id ? next : message)
            : [...conversation.messages, next] };
        }));
      }, {
        conversationId: backendId,
        source: activeSource,
        onConversationId: receivedId => {
          if (request.current !== running) return;
          setConversations(current => current.map(conversation => conversation.id === id
            ? { ...conversation, backendId: receivedId } : conversation));
          syncConversationUrl(receivedId);
        },
        onAttachments: receivedAttachments => {
          if (request.current !== running || !lastUserId) return;
          setConversations(current => current.map(conversation => conversation.id !== id ? conversation : {
            ...conversation,
            messages: conversation.messages.map(message => {
              if (message.id !== lastUserId || !message.attachments?.length) return message;
              return {
                ...message,
                attachments: receivedAttachments.map((attachment, index) => ({
                  ...(message.attachments?.[index] || {}),
                  ...attachment,
                  id: message.attachments?.[index]?.id || `${message.id}-${index}`,
                  size: typeof attachment.size === "number" ? attachment.size : message.attachments?.[index]?.size || 0,
                })) as LocalAttachment[],
              };
            }),
          }));
        },
      });
      if (request.current === running) {
        running.networkDone = true;
        setConversations(current => current.map(conversation => conversation.id === id
          ? { ...conversation, messages: conversation.messages.map(message => message.id === assistantId ? { ...message, complete: true } : message) } : conversation));
      }
    } catch (error) {
      if (request.current === running) {
        const code = running.controller.signal.aborted ? "timeout" : error instanceof ChatRequestError ? error.code : "failed";
        request.current = null;
        running.controller.abort();
        window.clearTimeout(running.thinkingTimer);
        setPendingId(null);
        setAnimatedId(null);
        setThinkingReply(null);
        setConversations(current => current.map(conversation => conversation.id === id ? restoreReply(conversation, running, code) : conversation));
        if (!replaced) setDraft(current => current || conversationMessages.findLast(message => message.role === "user")?.text || "");
      }
    } finally {
      window.clearTimeout(running.timeout);
      // Successful requests remain cancellable until the buffered presentation finishes.
    }
  }

  async function send() {
    if (restoring || loadError) return;
    const wasVoiceActive = voiceStatus !== "idle";
    if (wasVoiceActive) {
      if (voiceSendLock.current) return;
      voiceSendLock.current = true;
      const finalized = await stopDictation();
      voiceSendLock.current = false;
      if (!finalized) return;
    }
    const text = (wasVoiceActive ? voiceLastDraft.current : draft).trim();
    if (!text && !files.length) return;
    if (text.length > AI_LIMITS.messageChars) {
      setComposerError(copy.errors.too_long);
      return;
    }
    // `voiceStatus` belongs to the render in which send() started. When send
    // waits for the final transcription event, that closure can still contain
    // "recording" even though finishVoiceSession() has already settled the
    // voice connection. The successful voice path has already finalized the
    // session, so do not reject the same send because of that stale snapshot.
    if (request.current || fileRead.current || (!wasVoiceActive && voiceStatus !== "idle")) return;
    const failedUser = active?.error && !active.retryMessageId ? messages.findLast(message => message.role === "user") : undefined;
    if (failedUser && failedUser.text.trim() === text && !files.length) { retry(); return; }
    const origin = files.length
      ? (draftAttachmentPreview.current?.querySelector("img")?.getBoundingClientRect() ?? composer.current?.getBoundingClientRect() ?? null)
      : (input.current || composer.current)?.getBoundingClientRect() ?? null;
    const mobileComposer = publicAskAi && isMobileChatLayout();
    const keepInputFocus = document.activeElement === input.current;
    if (mobileComposer) followIfPinned();
    else followBottom();
    const message: Message = { id: crypto.randomUUID(), text, role: "user", complete: true, ...(files.length ? { attachments: files } : {}) };
    clearUserMessageFlight();
    if (origin && !(mobileComposer && showLatest)) {
      setUserMessageFlight({
        id: message.id,
        fromX: origin.left + origin.width / 2,
        fromY: origin.top + origin.height / 2,
        targetX: 0,
        targetY: 0,
        width: 0,
        height: 0,
        phase: "pending",
      });
    }
    const id = activeId ?? crypto.randomUUID();
    const source = active?.source ?? sourceFromQuery.current ?? undefined;
    const conversationMessages = [...messages, message];
    if (activeId) {
      setConversations(current => current.map(conversation => conversation.id === activeId
        ? { ...conversation, messages: [...conversation.messages, message] } : conversation));
    } else {
      setConversations(current => [{ id, title: (text || files[0]?.name || "Attachments").replace(/\s+/g, " ").slice(0, 80), messages: [message], ...(source ? { source } : {}) }, ...current]);
      setActiveId(id);
    }
    // A local UUID is not a server conversation URL. The response supplies it.
    syncConversationUrl(active?.backendId || null);
    setDraft("");
    setComposerError("");
    setFiles([]); setFileError("");
    setAttachmentsOpen(false);
    if (!mobileComposer || keepInputFocus) input.current?.focus({ preventScroll: true });
    void reply(id, conversationMessages, undefined, source);
  }

  async function selectFiles(selected: FileList | null) {
    if (!selected?.length || fileRead.current) return;
    setAttachmentsOpen(false); setFileError("");
    const incoming = Array.from(selected);
    const existing = messages.flatMap(message => message.attachments || []).concat(files);
    if (existing.length + incoming.length > FILE_LIMITS.count || existing.reduce((sum, file) => sum + file.size, 0) + incoming.reduce((sum, file) => sum + file.size, 0) > FILE_LIMITS.totalBytes) {
      setFileError(copy.attachmentLimit); return;
    }
    const stored = conversations.flatMap(conversation => conversation.messages.flatMap(message => message.attachments || [])).reduce((sum, file) => sum + file.size, 0);
    if (stored + files.reduce((sum, file) => sum + file.size, 0) + incoming.reduce((sum, file) => sum + file.size, 0) > 20 * 1024 * 1024) {
      setFileError(copy.attachmentSessionLimit); return;
    }
    const controller = new AbortController(); fileRead.current = controller; setPreparing(0);
    try {
      const loaded: LocalAttachment[] = [];
      for (let i = 0; i < incoming.length; i++) loaded.push(await readAttachment(incoming[i], controller.signal, progress => {
        if (fileRead.current === controller) setPreparing(Math.round((i + progress / 100) / incoming.length * 100));
      }));
      if (fileRead.current === controller && !controller.signal.aborted) setFiles(current => [...current, ...loaded]);
    } catch (error) {
      if (fileRead.current === controller && !controller.signal.aborted) setFileError(attachmentErrorMessage(error, locale));
    } finally {
      if (fileRead.current === controller) { fileRead.current = null; setPreparing(null); }
    }
  }

  function retry() {
    if (!active || request.current) return;
    if (active.retryMessageId) { regenerate(active.retryMessageId); return; }
    followBottom();
    const lastUserIndex = active.messages.findLastIndex(message => message.role === "user");
    const completeMessages = active.messages.slice(0, lastUserIndex + 1).filter(message => message.complete || (message.stopped && message.text.trim()));
    if (draft.trim() === completeMessages.at(-1)?.text.trim()) setDraft("");
    setConversations(current => current.map(conversation => conversation.id === active.id ? { ...conversation, messages: completeMessages } : conversation));
    void reply(active.id, completeMessages, undefined, active.source);
  }

  function regenerate(messageId: string) {
    if (!active || request.current) return;
    const index = active.messages.findIndex(message => message.id === messageId);
    const previous = active.messages[index];
    if (!previous?.complete || previous.role !== "assistant" || active.messages[index - 1]?.role !== "user") return;
    // Exclude the old answer and all later turns from this request; retain them in the UI.
    void reply(active.id, active.messages.slice(0, index), previous, active.source);
  }

  function setFeedback(messageId: string, feedback: Feedback) {
    setConversations(current => current.map(conversation => conversation.id === activeId
      ? { ...conversation, messages: conversation.messages.map(message => message.id === messageId ? { ...message, feedback } : message) } : conversation));
  }

  function saveCard(messageId: string, value: MessageCardContent) {
    const card = validateMessageCard(value);
    if (!card) return;
    setConversations(current => current.map(conversation => conversation.id === activeId
      ? { ...conversation, messages: conversation.messages.map(message => message.id === messageId && message.card && message.complete
        && message.text.length + messageCardText(card).length + 2 <= AI_LIMITS.assistantChars ? { ...message, card } : message) } : conversation));
  }

  function applySuggestion(value: string) {
    setDraft(value);
    input.current?.focus({ preventScroll: true });
    window.requestAnimationFrame(() => input.current?.setSelectionRange(value.length, value.length));
  }

  const historyProps = { conversations, activeId, onSelect: chooseConversation, onNew: () => chooseConversation(null), showExplore: publicAskAi, onNavigate: publicAskAi ? closeDrawer : undefined, historyError, onRefresh: () => { void refreshHistory(); } };
  const hideWelcome = hasMessages || restoring || loadError;
  const thinkingIndicator = <div key={`thinking-${animatedId}`} className={styles.assistant} role="status" aria-label={copy.thinking}>
    <div className={styles.thinkingIndicator} data-ready={contentArrived && thinkingReply?.ready} aria-hidden="true"><span className={styles.thinkingDot} /></div>
  </div>;
  const flightMessage = userMessageFlight ? messages.find(message => message.id === userMessageFlight.id) : null;
  const flightStyle = userMessageFlight ? {
    left: `${userMessageFlight.targetX}px`,
    top: `${userMessageFlight.targetY}px`,
    width: `${userMessageFlight.width}px`,
    height: `${userMessageFlight.height}px`,
    "--user-message-flight-dx": `${userMessageFlight.fromX - userMessageFlight.targetX - userMessageFlight.width / 2}px`,
    "--user-message-flight-dy": `${userMessageFlight.fromY - userMessageFlight.targetY - userMessageFlight.height / 2}px`,
  } as CSSProperties : undefined;

  return <div ref={root} className={`${styles.chat} ${embedded ? styles.embedded : ""} ${account ? styles.account : ""} ${accountFullScreen ? styles.accountFullScreen : ""}`} data-embedded={embedded || undefined} data-account={account || undefined} data-account-fullscreen={accountFullScreen || undefined} data-ambient-page={ambientPage || undefined} data-public-chat={publicAskAi || undefined} data-mobile-layout={mobileLayout || undefined} data-mobile-menu={mobileMenu.phase} data-collapsed={collapsed} data-ui-ready={uiReady} data-welcome={!hideWelcome} data-test-site={TEST_SITE || undefined} data-no-translate dir={locale === "ar" ? "rtl" : "ltr"}>
    {!TEST_SITE && <aside id="ai-chat-sidebar" className={styles.sidebar} aria-label={copy.chatSidebar}>
      <div className={styles.sidebarTop}>
        <span className={styles.sidebarTitle}>BlueMind AI</span>
        <button className={`${styles.iconControl} ${styles.sidebarToggle}`} type="button" onClick={toggleSidebar}
        aria-label={collapsed ? copy.expandSidebar : copy.collapseSidebar} title={collapsed ? copy.expandSidebar : copy.collapseSidebar} aria-expanded={!collapsed} aria-controls="ai-chat-sidebar">
        {collapsed && <BlueMindLogo className={styles.toggleLogo} solid />}
        {collapsed ? <PanelLeftOpen className={styles.toggleGlyph} size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
      </button></div>
          <History {...historyProps} compact={collapsed} />
    </aside>}

    {!TEST_SITE && publicAskAi && <div id="ai-chat-history" ref={mobileMenu.menu} className={`${styles.drawer} ${styles.mobileDrawer}`} role="dialog" aria-modal={mobileMenu.expanded || undefined} aria-label={copy.chatSidebar} aria-hidden={!mobileMenu.expanded} inert={!mobileMenu.expanded}>
      <div className={styles.drawerInner}>
        <div className={`${styles.sidebarTop} ${styles.mobileDrawerTop}`}>
          <span dir="ltr">BlueMind AI</span>
          <button className={styles.iconControl} type="button" aria-label={copy.closeSidebar} title={copy.closeSidebar} onClick={closeDrawer}><X size={24} strokeWidth={2} aria-hidden="true" /></button>
        </div>
        <History {...historyProps} mobileNavigation />
      </div>
    </div>}
    {!TEST_SITE && !publicAskAi && <dialog id="ai-chat-history" ref={drawer} className={styles.drawer} aria-label={copy.chatSidebar} data-open={drawerOpen ? "true" : "false"} data-closing={drawerClosing ? "true" : "false"} onClose={() => { setDrawerOpen(false); setDrawerClosing(false); }} onCancel={event => {
      if (accountFullScreen) {
        event.preventDefault();
        closeDrawer();
      } else setDrawerOpen(false);
    }} onClick={event => {
      if (event.target === event.currentTarget) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX > bounds.right || event.clientX < bounds.left) closeDrawer();
      }
    }}>
      <div className={styles.drawerInner}>
        <div className={`${styles.sidebarTop} ${accountFullScreen ? styles.accountDrawerTop : ""}`}>
          {accountFullScreen && <div className={styles.accountDrawerBrand}>
            <BlueMindLogo className={styles.accountDrawerLogo} solid aria-hidden="true" />
            <h2>BlueMind AI</h2>
          </div>}
          {accountFullScreen && <div className={styles.accountDrawerActions}><LanguageSelector rootClassName={styles.accountLanguage} buttonClassName={styles.accountLanguageButton} menuClassName={styles.accountLanguageMenu} /><button className={styles.iconControl} type="button" aria-label={copy.closeSidebar} title={copy.closeSidebar} onClick={closeDrawer}><X size={20} /></button></div>}
          {!accountFullScreen && <button className={styles.iconControl} type="button" aria-label={copy.closeSidebar} title={copy.closeSidebar} onClick={closeDrawer}><X size={20} /></button>}
        </div>
        <History {...historyProps} accountMode={accountFullScreen} />
      </div>
    </dialog>}

    <div ref={mobileMenu.panel} className={styles.chatPanel} onTransitionEnd={mobileMenu.transitionEnd}>
    <main className={styles.main} data-chat-main={ambientPage ? "true" : undefined} inert={mobileMenu.active} aria-hidden={mobileMenu.active || undefined}>
      <div className={styles.topbar}>
        {TEST_SITE ? <>
          <button className={`${styles.iconControl} ${accountFullScreen ? styles.accountMenuButton : styles.mobileMenu}`} type="button" aria-label={siteMenuOpen ? copy.closeSidebar : copy.menu} title={siteMenuOpen ? copy.closeSidebar : copy.menu} aria-expanded={siteMenuOpen} aria-controls="site-navigation-panel" onClick={() => setSiteMenuOpen(open => !open)}><Menu size={21} aria-hidden="true" /></button>
        </> : accountFullScreen ? <>
          <button className={`${styles.iconControl} ${styles.accountMenuButton}`} type="button" aria-label={drawerOpen ? copy.closeSidebar : copy.menu} title={drawerOpen ? copy.closeSidebar : copy.menu} aria-expanded={drawerOpen} aria-controls="ai-chat-history" onClick={drawerOpen ? closeDrawer : openDrawer}><Menu size={21} aria-hidden="true" /></button>
        </> : publicAskAi ? <>
          <button ref={mobileMenu.trigger} className={`${styles.iconControl} ${styles.mobileMenu}`} type="button" aria-label={copy.openSidebar} title={copy.openSidebar} aria-expanded={mobileMenu.expanded} aria-controls="ai-chat-history" onClick={openDrawer}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M2 9h20" />
              <path d="M2 15h13" />
            </svg>
          </button>
          <span className={styles.mobileBrand} dir="ltr">BlueMind AI</span>
        </> : <>
          <button className={`${styles.iconControl} ${styles.mobileMenu}`} type="button" aria-label={copy.openSidebar} title={copy.openSidebar} onClick={openDrawer}><Menu size={22} /></button>
          <Link href="/" className={styles.iconControl} aria-label={copy.close} title={copy.close} onNavigate={event => {
            if ((draft.trim() || files.length || preparing !== null) && !window.confirm(copy.discardMessage)) event.preventDefault();
          }}><X size={22} aria-hidden="true" /></Link>
        </>}
      </div>

      <div className={styles.content}>
        {restoring || loadError ? <div className={styles.conversationStatus} role={loadError ? "alert" : "status"} data-conversation-loading={restoring}>
          <p>{loadError ? ui.loadError : ui.loading}</p>
          {loadError && <button type="button" onClick={() => { if (activeId) void loadConversation(activeId, active?.backendId || activeId); }}>{copy.retry}</button>}
        </div> : null}
        <div className={styles.empty} data-hidden={hideWelcome} aria-hidden={hideWelcome} inert={hideWelcome}>
          {!publicAskAi && <BlueMindLogo className={styles.brandSymbol} solid priority />}
          <h1>BlueMind AI</h1>
          {TEST_SITE && !publicAskAi
            ? <div className={styles.welcomeLineViewport} aria-live="polite">
              <p className={styles.welcomeLine} dir={locale === "ar" ? "rtl" : "ltr"}>{testWelcomeLines[locale][welcomeIndex]}</p>
            </div>
            : <p>{landingCopy.heading}</p>}
          {!TEST_SITE && !publicAskAi && <p className={styles.emptyIntro}>{copy.intro}</p>}
          {publicAskAi && <div className={styles.mobileSuggestions} data-hidden={Boolean(draft.trim())} aria-hidden={Boolean(draft.trim())} inert={Boolean(draft.trim())}>
            <div className={styles.suggestions}>
              {landingCopy.suggestions.map(suggestion => <button className={styles.chip} key={suggestion} type="button" onPointerDown={event => event.preventDefault()} onClick={() => applySuggestion(suggestion)}>{suggestion}</button>)}
            </div>
          </div>}
        </div>
        <div ref={history} className={styles.messageScroll} data-active={hasMessages && !restoring && !loadError} tabIndex={hasMessages ? 0 : -1} aria-label={copy.message}>
          <div ref={messageList} className={styles.messages} role="log" aria-label={copy.conversation} aria-live="polite" aria-relevant="additions text">
            {visibleMessages.map(message => message.id === thinkingTarget ? thinkingIndicator : message.role === "assistant" ? <AssistantMessage key={message.id} id={message.id}
              text={message.text} card={message.card} complete={message.complete} stopped={message.stopped}
              animate={message.id === animatedId} pending={pending && message.id === animatedId}
              signal={message.id === animatedId ? request.current?.controller.signal : undefined} onPresented={onPresented}
              feedback={message.feedback} generating={pendingId !== null}
              onFeedback={onFeedback} onRegenerate={onRegenerate} onSaveCard={onSaveCard} />
              : renderUserMessage(message))}
            {active?.stopped && <p className={styles.fileStatus} role="status">{copy.errors.stopped}</p>}
            {active?.error && <div className={styles.replyError} role="alert"><p>{copy.errors[active.error]}</p><button type="button" onClick={retry} disabled={pending}>{copy.retry}</button></div>}
          </div>
        </div>
        {hasMessages && showLatest && !restoring && <button className={styles.latestButton} type="button" aria-label={ui.latest} title={ui.latest} onMouseDown={event => {
          if (publicAskAi && isMobileChatLayout() && document.activeElement === input.current) event.preventDefault();
        }} onClick={followBottom}><ArrowDown size={20} aria-hidden="true" /></button>}
      </div>

      {flightMessage && userMessageFlight && <div className={styles.userMessageFlightLayer} aria-hidden="true">
        <div className={`${styles.message} ${styles.userMessageFlight}`} data-user-message-flight={userMessageFlight.phase} style={flightStyle}>
          {userMessageBody(flightMessage)}
        </div>
      </div>}

      <div className={styles.composerArea}>
        <div className={styles.suggestionReveal} data-hidden={hideWelcome} aria-hidden={hideWelcome} inert={hideWelcome}>
          <div className={styles.suggestionClip}><div className={styles.suggestions}>
            {landingCopy.suggestions.map(suggestion => <button className={styles.chip} key={suggestion} type="button" onPointerDown={event => event.preventDefault()} onClick={() => applySuggestion(suggestion)}>{suggestion}</button>)}
          </div></div>
        </div>
        <div className={styles.composerWrap}>
        {files.length > 0 && <div ref={draftAttachmentPreview} className={styles.attachmentTray} data-draft-preview="true"><AttachmentList files={files} onRemove={id => setFiles(current => current.filter(file => file.id !== id))} onOpen={setViewing} /></div>}
        <form ref={composer} className={styles.composer} data-expanded={composerFocused || Boolean(draft) || files.length > 0 || voiceStatus !== "idle"} data-voice-status={voiceStatus !== "idle" ? voiceStatus : undefined} onMouseDownCapture={event => {
          if (publicAskAi && isMobileChatLayout() && document.activeElement === input.current && (event.target as Element).closest("button")) event.preventDefault();
        }} onSubmit={event => { event.preventDefault(); void send(); }}>
          <input ref={imagePicker} type="file" accept={imageAccept} multiple hidden aria-label={copy.addImage} onChange={event => { void selectFiles(event.target.files); event.target.value = ""; }} />
          <input ref={documentPicker} type="file" accept={documentAccept} multiple hidden aria-label={copy.addFile} onChange={event => { void selectFiles(event.target.files); event.target.value = ""; }} />
          <div className={styles.attachmentArea} ref={attachmentArea}>
            <button ref={attachmentTrigger} className={styles.iconControl} type="button" aria-label={copy.addAttachment} title={copy.addAttachment} aria-expanded={attachmentsOpen} aria-controls={menuId} onClick={() => setAttachmentsOpen(value => !value)}><Plus size={22} /></button>
            {attachmentsOpen && <div ref={attachmentMenu} className={styles.attachmentMenu} id={menuId} role="menu" aria-label={copy.addAttachment}>
              <button role="menuitem" type="button" disabled={preparing !== null} onClick={() => { setAttachmentsOpen(false); imagePicker.current?.click(); }}><ImageIcon size={18} />{copy.addImage}</button>
              <button role="menuitem" type="button" disabled={preparing !== null} onClick={() => { setAttachmentsOpen(false); documentPicker.current?.click(); }}><File size={18} />{copy.addFile}</button>
              <p className={styles.attachmentHint}>{ui.fileTypes.replace("{count}", String(FILE_LIMITS.count)).replace("{file}", String(FILE_LIMITS.fileBytes / 1024 / 1024)).replace("{total}", String(FILE_LIMITS.totalBytes / 1024 / 1024))}</p>
            </div>}
          </div>
          <div className={styles.inputShell} data-voice-active={voiceStatus !== "idle" || undefined}>
            {voiceStatus !== "idle" && <div className={styles.inputOverlay} aria-hidden="true" dir="auto">
              <span>{voiceBase.current}</span>{voiceSegments.map(segment => <span key={segment.id} className={segment.partial ? styles.voiceSegmentPartial : styles.voiceSegmentFinal}>{segment.text}</span>)}
            </div>}
            <textarea ref={input} className={styles.input} rows={1} dir="auto" aria-label={copy.message} placeholder={copy.placeholder} value={draft}
            onFocus={() => setComposerFocused(true)} onBlur={() => setComposerFocused(false)}
            maxLength={AI_LIMITS.messageChars}
            onChange={event => { if (voiceStatus !== "idle") { voiceBase.current = event.target.value; voiceSegmentsRef.current = []; setVoiceSegments([]); voiceLastDraft.current = event.target.value; } setVoiceError(""); setComposerError(""); setDraft(event.target.value); }} onKeyDown={event => {
              const touchComposer = publicAskAi && matchMedia("(max-width: 767px), (hover: none) and (pointer: coarse)").matches;
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229 && !touchComposer) { event.preventDefault(); void send(); }
            }} />
          </div>
          <button className={styles.voiceControl} data-listening={voiceStatus === "recording" || undefined} type="button" disabled={voiceStatus === "finalizing"} aria-label={voiceStatus === "recording" ? copy.stopDictation : voiceCanResume ? (copy.resumeDictation || copy.startDictation) : copy.startDictation} title={voiceStatus === "recording" ? copy.stopDictation : voiceCanResume ? (copy.resumeDictation || copy.startDictation) : copy.startDictation} aria-pressed={voiceStatus === "recording"} onClick={toggleDictation}>
            {voiceStatus === "recording" ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
          </button>
          {pendingId !== null
            ? <button key="stop" className={styles.primarySend} type="button" onClick={stopReply} aria-label={copy.stopResponse} title={copy.stopResponse}><Square size={16} fill="currentColor" aria-hidden="true" /></button>
            : <button key="send" className={styles.primarySend} type="submit" disabled={restoring || loadError || (!draft.trim() && !files.length) || preparing !== null || voiceStatus === "connecting" || voiceStatus === "finalizing"} aria-label={copy.sendMessage} title={copy.sendMessage}><ArrowUp size={21} aria-hidden="true" /></button>}
        </form>
        </div>
        {preparing !== null && <div className={styles.fileStatus} role="status">{copy.preparing}: {preparing}% <button type="button" onClick={() => { fileRead.current?.abort(); fileRead.current = null; setPreparing(null); }}>{copy.cancel}</button></div>}
        {fileError && <div className={styles.fileStatus} role="alert">{fileError}</div>}
        {composerError && <div className={styles.fileStatus} role="alert">{composerError}</div>}
        {voiceStatus !== "idle" && <div className={styles.voiceStatus} role="status" aria-live="polite">
          <span className={styles.voiceWaveform} aria-hidden="true">{voiceLevels.map((level, index) => <i key={index} style={{ transform: `scaleY(${Math.max(.18, level)})` }} />)}</span>
          <span>{voiceStatus === "connecting" ? voiceMessage("connecting") : voiceStatus === "finalizing" ? voiceMessage("finalizing") : voiceMessage("recording")}</span>
          {voiceStatus === "recording" && <button type="button" onClick={() => { void stopDictation(); }}>{copy.stopDictation}</button>}
          {voiceStatus !== "finalizing" && <button type="button" onClick={cancelDictation}>{copy.cancelDictation}</button>}
        </div>}
        {voiceCanResume && voiceStatus === "idle" && <div className={styles.voiceStatus} role="status" aria-live="polite">
          <span>{copy.voiceReady || copy.voiceNoSpeech}</span><button type="button" onClick={() => { void startDictation(); }}>{copy.resumeDictation || copy.startDictation}</button><button type="button" onClick={clearDictationText}>{copy.clearDictation || copy.cancelDictation}</button>
        </div>}
        {voiceError && <div className={styles.voiceStatus} role="alert">{voiceError}</div>}
        {!TEST_SITE && !publicAskAi && <p className={styles.status} role="status">{available ? copy.availableStatus : copy.unavailableStatus}</p>}
      </div>
    </main>
    {publicAskAi && <button className={styles.menuScrim} type="button" tabIndex={-1} aria-label={copy.closeSidebar} aria-hidden={!mobileMenu.active} disabled={!mobileMenu.active} {...mobileMenu.scrimProps} />}
    </div>
    {TEST_SITE && <SiteMenuOverlay open={siteMenuOpen} onClose={closeSiteMenu} currentPath={accountFullScreen ? "/blue-mind-ai" : "/ask-ai"} titleOverride="BlueMind AI" side={locale === "ar" ? "right" : "left"} />}
    {viewing && <ImageViewer file={viewing} onClose={() => setViewing(null)} />}
  </div>;
}
