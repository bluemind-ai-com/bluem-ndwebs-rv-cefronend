"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./checkout-dialog.module.css";

export default function CheckoutDialog({ children, onClose, labelledBy, step }: {
  children: ReactNode; onClose: () => void; labelledBy: string; step?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted || !ref.current) return;
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    const y = window.scrollY;
    const body = document.body;
    const saved = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow };
    const overflow = document.documentElement.style.overflow;
    Object.assign(body.style, { position: "fixed", top: `-${y}px`, width: "100%", overflow: "hidden" });
    document.documentElement.style.overflow = "hidden";
    const viewport = window.visualViewport;
    const sync = () => {
      dialog.style.setProperty("--checkout-height", `${viewport?.height ?? window.innerHeight}px`);
      dialog.style.setProperty("--checkout-top", `${viewport?.offsetTop ?? 0}px`);
      const active = document.activeElement as HTMLElement | null;
      if (active && dialog.contains(active) && active.matches("input, textarea, select")) {
        const content = dialog.firstElementChild as HTMLElement;
        const a = active.getBoundingClientRect(), box = content.getBoundingClientRect();
        if (a.bottom > box.bottom - 20) content.scrollTop += a.bottom - box.bottom + 20;
        else if (a.top < box.top + 64) content.scrollTop -= box.top + 64 - a.top;
      }
    };
    dialog.showModal();
    sync();
    viewport?.addEventListener("resize", sync);
    viewport?.addEventListener("scroll", sync);
    dialog.addEventListener("focusin", sync);
    return () => {
      viewport?.removeEventListener("resize", sync);
      viewport?.removeEventListener("scroll", sync);
      dialog.removeEventListener("focusin", sync);
      dialog.close();
      Object.assign(body.style, saved);
      document.documentElement.style.overflow = overflow;
      window.scrollTo({ top: y, behavior: "instant" });
      previous?.focus({ preventScroll: true });
    };
  }, [mounted]);
  useEffect(() => { if (ref.current?.firstElementChild) ref.current.firstElementChild.scrollTop = 0; }, [step]);
  if (!mounted) return null;
  return createPortal(<dialog ref={ref} className={styles.viewport} aria-labelledby={labelledBy}
    onCancel={event => { event.preventDefault(); close.current(); }}
    onClick={event => { if (event.target === event.currentTarget) close.current(); }}>
    {children}
  </dialog>, document.body);
}
