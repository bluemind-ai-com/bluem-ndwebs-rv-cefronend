"use client";

import Image from "next/image";
import { ArrowUp, Mic, MousePointer2, Plus } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { INTRO_CARDS, INTRO_LOGO, INTRO_PROMPT, INTRO_STORAGE_KEY, INTRO_TIMING as T, introAsset } from "./intro-config";
import { cardFrame, ease, fragmentClip, introLayout, logoFrame, mix, orbitPoint, progress, type IntroLayout, type Rect } from "./intro-motion";
import styles from "./brand-intro.module.css";

let visited = false;
const rect = (element: Element): Rect => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

export default function BrandIntro(_props: { replayOnRefresh?: boolean }) {
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLDivElement>(null);
  const send = useRef<HTMLSpanElement>(null);
  const typed = useRef<HTMLSpanElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const orbitBackground = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const fragments = useRef<(HTMLDivElement | null)[]>([]);
  const layout = useRef<IntroLayout | null>(null);
  const finish = useCallback(() => setActive(false), []);

  useLayoutEffect(() => {
    let seen = visited;
    try { seen ||= sessionStorage.getItem(INTRO_STORAGE_KEY) === "complete"; } catch { /* Storage is optional. */ }
    if (!seen && window.scrollY < 10 && !matchMedia("(prefers-reduced-motion: reduce)").matches) setActive(true);
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timeout = window.setTimeout(finish, 5000);
    const files = [...INTRO_CARDS.map(({ file }) => introAsset(file)), INTRO_LOGO];
    Promise.all(files.map(async (src) => {
      const image = new window.Image();
      image.src = src;
      await image.decode();
    })).then(() => {
      if (!cancelled) { clearTimeout(timeout); setReady(true); }
    }).catch(() => {
      if (!cancelled) {
        console.warn("BlueMind intro skipped: an animation asset could not be loaded.");
        finish();
      }
    });
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [active, finish]);

  useLayoutEffect(() => {
    if (!active || !root.current) return;
    visited = true;
    try { sessionStorage.setItem(INTRO_STORAGE_KEY, "complete"); } catch { /* In-memory fallback remains active. */ }
    const previousFocus = document.activeElement as HTMLElement | null;
    const { overflow, paddingRight } = document.body.style;
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    const siblings = Array.from(document.body.children).filter((node): node is HTMLElement => node instanceof HTMLElement && node !== root.current);
    const inertStates = siblings.map((node) => node.inert);
    siblings.forEach((node) => { node.inert = true; });
    document.body.style.overflow = "hidden";
    if (gutter) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + gutter}px`;
    const headerLogo = document.querySelector<HTMLElement>("header [data-bluemind-logo]");
    const visibility = headerLogo?.style.visibility ?? "";
    if (headerLogo) headerLogo.style.visibility = "hidden";
    const measure = () => {
      if (!root.current || !input.current || !send.current || !headerLogo) { finish(); return; }
      const bounds = root.current.getBoundingClientRect();
      layout.current = introLayout(bounds.width, bounds.height, rect(input.current), rect(send.current), rect(headerLogo));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root.current);
    if (headerLogo) observer.observe(headerLogo);
    if (input.current) observer.observe(input.current);
    window.addEventListener("resize", measure);
    skip.current?.focus({ preventScroll: true });
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if (event.key === "Tab") {
        event.preventDefault();
        (skip.current?.disabled ? root.current : skip.current)?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", keyboard);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const motionChanged = () => { if (motion.matches) finish(); };
    motion.addEventListener("change", motionChanged);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      document.removeEventListener("keydown", keyboard);
      motion.removeEventListener("change", motionChanged);
      siblings.forEach((node, index) => { node.inert = inertStates[index]; });
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      if (headerLogo) headerLogo.style.visibility = visibility;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [active, finish]);

  useEffect(() => {
    if (!active || !ready) return;
    let frame = 0;
    let elapsed = 0;
    let previous: number | null = null;
    const visible = () => { previous = null; };
    document.addEventListener("visibilitychange", visible);
    const render = (now: number) => {
      if (previous !== null && !document.hidden) elapsed += now - previous;
      previous = now;
      const l = layout.current;
      if (!l || !root.current) { finish(); return; }
      const t = Math.min(elapsed, T.end);
      if (t >= T.flight) {
        const target = document.querySelector("header [data-bluemind-logo]");
        if (target) l.target = rect(target);
        if (skip.current && !skip.current.disabled) {
          skip.current.disabled = true;
          skip.current.style.visibility = "hidden";
          if (document.activeElement === skip.current) root.current.focus({ preventScroll: true });
        }
      }
      root.current.dataset.phase = t < T.send ? "chat" : t < T.orbit ? "emerge" : t < T.converge ? "orbit" : t < T.assembled ? "assemble" : t < T.flight ? "hold" : "handoff";
      if (typed.current) typed.current.textContent = INTRO_PROMPT.slice(0, Math.floor(INTRO_PROMPT.length * progress(t, T.typing, T.typed)));
      if (chat.current) chat.current.style.opacity = String(1 - progress(t, T.send + 60, 3000));
      if (backdrop.current) backdrop.current.style.opacity = String(1 - ease(progress(t, T.flight, T.end - 120)));
      if (orbitBackground.current) orbitBackground.current.style.opacity = String(progress(t, T.send, T.orbit));
      if (caption.current) caption.current.style.opacity = String(progress(t, 3180, T.orbit) * (1 - progress(t, T.converge, T.converge + 350)));
      if (send.current) {
        send.current.style.transform = `scale(${1 - 0.16 * Math.sin(Math.PI * progress(t, T.send - 80, T.send + 80))})`;
        send.current.style.backgroundColor = t < T.typing ? "#aebcc7" : "#123d5c";
      }
      if (cursor.current) {
        const p = ease(progress(t, T.typed, T.send));
        cursor.current.style.transform = `translate3d(${l.send.x + l.send.width / 2 + mix(75, 0, p)}px,${l.send.y + l.send.height / 2 + mix(55, 0, p)}px,0)`;
        cursor.current.style.opacity = String(progress(t, 1740, T.typed) * (1 - progress(t, 2440, 2740)));
      }
      INTRO_CARDS.forEach((_, index) => {
        const card = cards.current[index];
        if (card) {
          const f = cardFrame(index, t, l);
          card.style.width = `${f.width}px`;
          card.style.transform = `translate3d(${f.x}px,${f.y}px,0)`;
          card.style.opacity = String(f.opacity);
          card.style.clipPath = `inset(0 0 ${(1 - f.reveal) * 100}% 0 round 8px)`;
        }
        const fragment = fragments.current[index];
        if (fragment) {
          const p = ease(progress(t, T.converge, T.assembled));
          const origin = orbitPoint(index, 0, l);
          const size = l.logoSize * mix(0.22, 1, p);
          fragment.style.width = `${l.logoSize}px`;
          fragment.style.height = `${l.logoSize}px`;
          fragment.style.transform = `translate3d(${mix(origin.x, l.cx, p) - size / 2}px,${mix(origin.y, l.cy, p) - size / 2}px,0) scale(${size / l.logoSize})`;
          fragment.style.opacity = String(t >= T.assembled ? 0 : progress(t, T.converge + 50, 7800));
        }
      });
      if (logo.current) {
        const f = logoFrame(t, l);
        logo.current.style.width = `${l.logoSize}px`;
        logo.current.style.height = `${l.logoSize}px`;
        logo.current.style.transform = `translate3d(${f.x}px,${f.y}px,0) scale(${f.width / l.logoSize},${f.height / l.logoSize})`;
        logo.current.style.opacity = String(Number(t >= T.assembled));
      }
      if (elapsed >= T.end) { finish(); return; }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", visible); };
  }, [active, ready, finish]);

  if (!active) return null;
  return createPortal(
    <div ref={root} className={styles.intro} role="dialog" tabIndex={-1} aria-modal="true" aria-label="BlueMind introduction" data-no-translate data-reveal-exclude dir="ltr">
      <div ref={backdrop} className={styles.backdrop}><div ref={orbitBackground} className={styles.orbitBackground} /></div>
      <div ref={chat} className={styles.chat} aria-hidden="true">
        <div className={styles.title}>BlueMind AI</div>
        <div className={styles.subtitle}>How can I help with your website?</div>
        <div ref={input} className={styles.input} data-intro-input>
          <span ref={typed} className={styles.prompt} />
          <div className={styles.tools}><Plus size={21} /><div><Mic size={19} /><span ref={send} className={styles.send}><ArrowUp size={21} /></span></div></div>
        </div>
        <div className={styles.suggestions}><span>Plan a website</span><span>Improve my website</span><span>Explore our services</span></div>
      </div>
      <div ref={cursor} className={styles.cursor} aria-hidden="true"><MousePointer2 size={26} fill="white" stroke="#0a2440" /></div>
      <div ref={caption} className={styles.caption} aria-hidden="true"><div>Your idea,</div><div>now a website.</div></div>
      {INTRO_CARDS.map((card, index) => <div key={card.file} ref={(node) => { cards.current[index] = node; }} className={styles.card} data-intro-card={index} aria-hidden="true">
        <Image src={introAsset(card.file)} alt="" width={900} height={Math.round(900 / card.ratio)} unoptimized loading="eager" />
      </div>)}
      {INTRO_CARDS.map((card, index) => <div key={card.file} ref={(node) => { fragments.current[index] = node; }} className={styles.fragment} style={{ clipPath: fragmentClip(index) }} aria-hidden="true">
        <Image src={INTRO_LOGO} alt="" width={1254} height={1254} unoptimized loading="eager" />
      </div>)}
      <div ref={logo} className={styles.logo} data-intro-logo aria-hidden="true"><Image src={INTRO_LOGO} alt="" width={1254} height={1254} unoptimized loading="eager" /></div>
      <button ref={skip} className={styles.skip} onClick={finish} aria-label="Skip introduction">Skip</button>
    </div>, document.body,
  );
}
