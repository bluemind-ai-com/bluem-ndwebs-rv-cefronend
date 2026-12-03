"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject, type TransitionEvent } from "react";

type Phase = "closed" | "opening" | "open" | "dragging" | "closing";
type Gesture = { id: number; x: number; y: number; start: number; lastX: number; lastTime: number; velocity: number; locked: boolean };
const narrowViewport = () => matchMedia("(max-width: 767px)").matches;

export function useMobileChatMenu(enabled: boolean, root: RefObject<HTMLDivElement | null>, side: "left" | "right" = "left", isMobileLayout = narrowViewport) {
  const direction = side === "right" ? -1 : 1;
  const [phase, setPhase] = useState<Phase>("closed");
  const currentPhase = useRef<Phase>("closed");
  const panel = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const restoreTrigger = useRef(false);
  const active = phase !== "closed";
  const expanded = active && phase !== "closing";

  const changePhase = useCallback((next: Phase) => {
    currentPhase.current = next;
    setPhase(next);
  }, []);
  const writeProgress = useCallback((progress: number) => {
    root.current?.style.setProperty("--chat-menu-progress", String(Math.max(0, Math.min(1, progress))));
  }, [root]);
  const progress = useCallback(() => {
    const node = panel.current;
    const width = menu.current?.getBoundingClientRect().width || 1;
    if (!node) return 0;
    const transform = getComputedStyle(node).transform;
    return transform === "none" ? 0 : Math.max(0, Math.min(1, direction * new DOMMatrixReadOnly(transform).m41 / width));
  }, [direction]);
  const finishClose = useCallback((restoreFocus = true) => {
    gesture.current = null;
    if (panel.current) panel.current.dataset.dragging = "false";
    writeProgress(0);
    changePhase("closed");
    restoreTrigger.current = restoreFocus;
  }, [writeProgress, changePhase]);
  const settle = useCallback((open: boolean) => {
    const previous = progress();
    gesture.current = null;
    if (panel.current) {
      // Commit the dragged position before restoring the shared CSS transition.
      panel.current.getBoundingClientRect();
      panel.current.dataset.dragging = "false";
    }
    changePhase(open ? "opening" : "closing");
    writeProgress(open ? 1 : 0);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(previous - (open ? 1 : 0)) < .001) {
      if (open) changePhase("open"); else finishClose();
    }
  }, [progress, changePhase, writeProgress, finishClose]);
  const open = useCallback(() => {
    if (!enabled || !isMobileLayout()) return;
    suppressClick.current = false;
    settle(true);
  }, [enabled, settle, isMobileLayout]);
  const close = useCallback(() => {
    if (currentPhase.current !== "closed") settle(false);
  }, [settle]);
  const transitionEnd = useCallback((event: TransitionEvent<HTMLDivElement>) => {
    if (event.target !== panel.current || event.propertyName !== "transform") return;
    if (currentPhase.current === "closing") finishClose();
    else if (currentPhase.current === "opening") changePhase("open");
  }, [finishClose, changePhase]);

  useLayoutEffect(() => {
    if (phase === "closed" && restoreTrigger.current) {
      restoreTrigger.current = false;
      if (trigger.current?.getClientRects().length) trigger.current.focus({ preventScroll: true });
    }
    if (phase === "opening" || phase === "open") {
      if (!menu.current?.contains(document.activeElement)) menu.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    }
  }, [phase]);

  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); return; }
      if (event.key !== "Tab") return;
      const focusable = Array.from(menu.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex="0"]') || [])
        .filter(el => el.getClientRects().length && !el.closest("[inert]"));
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !menu.current?.contains(document.activeElement))) {
        event.preventDefault(); last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (document.activeElement === last || !menu.current?.contains(document.activeElement))) {
        event.preventDefault(); first.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [active, close]);

  useEffect(() => {
    if (!enabled) return;
    let width = innerWidth;
    const resize = () => {
      if (!isMobileLayout()) finishClose(false);
      else if (innerWidth !== width && gesture.current) settle(true);
      width = innerWidth;
    };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (!motion.matches) return;
      if (currentPhase.current === "closing") finishClose();
      else if (currentPhase.current !== "closed") { writeProgress(1); changePhase("open"); }
    };
    window.addEventListener("resize", resize);
    motion.addEventListener("change", reduce);
    return () => { window.removeEventListener("resize", resize); motion.removeEventListener("change", reduce); };
  }, [enabled, finishClose, settle, writeProgress, changePhase, isMobileLayout]);

  function pointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!expanded || !event.isPrimary || event.button !== 0 || event.clientX < 24) return;
    suppressClick.current = false;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: progress(), lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, locked: false };
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.locked) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { gesture.current = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      current.locked = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      if (panel.current) panel.current.dataset.dragging = "true";
      changePhase("dragging");
    }
    event.preventDefault();
    const elapsed = event.timeStamp - current.lastTime;
    if (elapsed > 0) current.velocity = (event.clientX - current.lastX) / elapsed;
    current.lastX = event.clientX;
    current.lastTime = event.timeStamp;
    writeProgress(current.start + direction * dx / (menu.current?.getBoundingClientRect().width || 1));
  }
  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    if (!current.locked) return;
    const fast = event.timeStamp - current.lastTime < 120 && direction * current.velocity < -.45;
    settle(!(progress() < .72 || fast));
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function cancelGesture() {
    if (!gesture.current) return;
    const locked = gesture.current.locked;
    gesture.current = null;
    if (locked) settle(true);
  }

  return { phase, active, expanded, panel, menu, trigger, open, close, reset: finishClose, transitionEnd,
    scrimProps: {
      onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerUp,
      onPointerCancel: cancelGesture, onLostPointerCapture: cancelGesture,
      onClick: () => {
        if (suppressClick.current) { suppressClick.current = false; return; }
        if (currentPhase.current === "closing") open(); else close();
      },
    },
  };
}
