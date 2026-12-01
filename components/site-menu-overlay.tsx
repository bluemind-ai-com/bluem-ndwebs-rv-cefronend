"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLockup } from "./brand-lockup";
import { useLocalization } from "./localization-provider";
import { AiComingSoonLink, ComingSoonLink } from "./ai-coming-soon";
import { publicNavigationLabels, publicNavigationLinks } from "./public-navigation";
import styles from "./site-menu-overlay.module.css";

const panelText = {
  en: { close: "Close", title: "Menu", navigation: "Main navigation", signIn: "Sign in" },
  sv: { close: "St\u00e4ng", title: "Meny", navigation: "Huvudnavigation", signIn: "Logga in" },
  ar: { close: "\u0625\u063a\u0644\u0627\u0642", title: "\u0627\u0644\u0642\u0627\u0626\u0645\u0629", navigation: "\u0627\u0644\u062a\u0646\u0642\u0644 \u0627\u0644\u0631\u0626\u064a\u0633\u064a", signIn: "\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644" },
} as const;

const menuMotionDuration = 360;
type ScrollPosition = { x: number; y: number };
const TEST_SITE = process.env.NEXT_PUBLIC_TEST_SITE === "true";

function matchesCurrentPath(href: string, currentPath?: string) {
  if (!currentPath) return false;
  if (href === "/") return currentPath === "/";
  if (href === "/templates") return currentPath === "/templates" || currentPath.startsWith("/templates/");
  if (href === "/ask-ai") return currentPath === "/ask-ai" || currentPath === "/blue-mind-ai";
  return href === currentPath;
}

export default function SiteMenuOverlay({ open, onClose, scrollPosition, currentPath, titleOverride, side = "right" }: { open: boolean; onClose: () => void; scrollPosition?: ScrollPosition; currentPath?: string; titleOverride?: string; side?: "left" | "right" }) {
  const { locale } = useLocalization();
  const close = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const openFrame = useRef<number | null>(null);
  const closeRequested = useRef(false);
  const [closing, setClosing] = useState(false);
  const [entered, setEntered] = useState(open);
  const rtl = locale === "ar";
  const text = panelText[locale];
  const labels = publicNavigationLabels[locale];
  const visibleLinks = publicNavigationLinks;

  const requestClose = useCallback(() => {
    if (closeRequested.current) return;
    closeRequested.current = true;
    if (openFrame.current !== null) {
      window.cancelAnimationFrame(openFrame.current);
      openFrame.current = null;
    }
    setClosing(true);
    setEntered(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      if (openFrame.current !== null) {
        window.cancelAnimationFrame(openFrame.current);
        openFrame.current = null;
      }
      closeRequested.current = false;
      setClosing(false);
      setEntered(false);
      openFrame.current = window.requestAnimationFrame(() => {
        openFrame.current = null;
        setEntered(true);
      });
      return () => {
        if (openFrame.current !== null) {
          window.cancelAnimationFrame(openFrame.current);
          openFrame.current = null;
        }
      };
    }
    if (openFrame.current !== null) {
      window.cancelAnimationFrame(openFrame.current);
      openFrame.current = null;
    }
    setClosing(true);
    setEntered(false);
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      closeRequested.current = false;
      setClosing(false);
    }, menuMotionDuration);
    return () => {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, [open]);

  useEffect(() => () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    if (openFrame.current !== null) window.cancelAnimationFrame(openFrame.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const body = document.body;
    const root = document.documentElement;
    // The parent ref can be one render behind the click on mobile Safari.
    // A zero ref is only useful at the top; otherwise read the live position
    // before fixing the body so opening the menu cannot jump to the page start.
    const hasCapturedPosition = Number.isFinite(scrollPosition?.y) && (scrollPosition?.y ?? 0) > 0;
    const scrollX = hasCapturedPosition ? scrollPosition!.x : window.scrollX;
    const scrollY = hasCapturedPosition ? scrollPosition!.y : window.scrollY;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    const bodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const rootStyles = {
      overflow: root.style.overflow,
      scrollbarGutter: root.style.scrollbarGutter,
      scrollBehavior: root.style.scrollBehavior,
    };

    // Keep the document at its current coordinates while the fixed overlay is open.
    // This avoids both the scrollbar-width jump and iOS Safari's scroll restoration.
    root.style.scrollBehavior = "auto";
    window.scrollTo(scrollX, scrollY);
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = `-${scrollX}px`;
    body.style.right = "auto";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") requestClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      body.style.position = bodyStyles.position;
      body.style.top = bodyStyles.top;
      body.style.left = bodyStyles.left;
      body.style.right = bodyStyles.right;
      body.style.width = bodyStyles.width;
      body.style.overflow = bodyStyles.overflow;
      body.style.paddingRight = bodyStyles.paddingRight;
      root.style.overflow = rootStyles.overflow;
      root.style.scrollbarGutter = rootStyles.scrollbarGutter;
      root.style.scrollBehavior = rootStyles.scrollBehavior;
      window.scrollTo(scrollX, scrollY);
      previousFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open, requestClose, scrollPosition]);

  return (
    <div className={styles.overlay} data-side={side} data-test-site={TEST_SITE ? "true" : undefined} data-closing={closing || undefined} data-entered={entered ? "true" : undefined} aria-hidden={!open} inert={!open ? true : undefined} role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <section id="site-navigation-panel" className={styles.panel} data-entered={entered ? "true" : undefined} role="dialog" aria-modal="true" aria-labelledby="site-menu-title" dir={rtl ? "rtl" : "ltr"}>
        <header className={styles.header}>
          {TEST_SITE ? <Link href="/" className={styles.brand} aria-label="BlueMind Web Service home" onClick={requestClose}><BrandLockup solidLogo /></Link> : <h2 id="site-menu-title">{titleOverride || text.title}</h2>}
          <button ref={close} className={styles.close} type="button" onClick={requestClose} aria-label={text.close}><X size={TEST_SITE ? 20 : 22} aria-hidden="true" />{TEST_SITE && <span>{text.close}</span>}</button>
        </header>
        <div className={styles.content}>
          {TEST_SITE && <h2 id="site-menu-title">{titleOverride || text.title}</h2>}
          <nav className={styles.linkList} aria-label={text.navigation}>
            {visibleLinks.map(([href], index) => {
              if (matchesCurrentPath(href, currentPath)) return null;
              const originalIndex = publicNavigationLinks.findIndex(([candidate]) => candidate === href);
              const kind = href === "/quote" ? "pricing" : href === "/care" ? "subscriptions" : null;
              const content = <><span>{labels[originalIndex]}</span><ArrowRight size={20} aria-hidden="true" /></>;
              return kind ? (
                <ComingSoonLink key={href} href={href} kind={kind} onOpen={requestClose}>{content}</ComingSoonLink>
              ) : href === "/ask-ai" ? (
                <AiComingSoonLink key={href} href={href} onOpen={requestClose}>{content}</AiComingSoonLink>
              ) : (
                <Link key={href} href={href} onClick={requestClose}>{content}</Link>
              );
            })}
          </nav>
          {!TEST_SITE && <Link className={styles.signInLink} href="/sign-in" onClick={requestClose}><span>{text.signIn}</span><ArrowRight size={20} aria-hidden="true" /></Link>}
        </div>
      </section>
    </div>
  );
}
