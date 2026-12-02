"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocalization } from "../localization-provider";
import styles from "./home-scroll-reveal.module.css";

export default function HomeScrollReveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());
  const { locale } = useLocalization();

  useLayoutEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const groups = Array.from(scope.querySelectorAll<HTMLElement>("[data-home-reveal-group]"));
    const targets = (group: HTMLElement) => [
      ...(group.matches("[data-home-reveal]") ? [group] : []),
      ...group.querySelectorAll<HTMLElement>("[data-home-reveal]"),
    ];
    let observer: IntersectionObserver | undefined;
    const show = (group: HTMLElement, animate: boolean) => {
      seen.current.add(group.dataset.homeRevealGroup!);
      targets(group).forEach(target => { target.dataset.homeRevealState = animate ? "visible" : "shown"; });
      observer?.unobserve(group);
    };

    if (!media.matches && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const group = entry.target as HTMLElement;
          if (entry.isIntersecting && !seen.current.has(group.dataset.homeRevealGroup!)) show(group, true);
        });
      }, { threshold: 0.01, rootMargin: "0px 0px -8% 0px" });
    }
    groups.forEach(group => {
      if (!observer) {
        show(group, false);
        return;
      }
      if (seen.current.has(group.dataset.homeRevealGroup!)) {
        // Restoring the saved locale must not cancel an entrance still in flight.
        targets(group).forEach(target => {
          if (target.dataset.homeRevealState !== "visible" || target.getAnimations().length === 0) target.dataset.homeRevealState = "shown";
        });
        return;
      }
      targets(group).forEach(target => { target.dataset.homeRevealState = "pending"; });
      observer.observe(group);
    });

    // Keyboard focus must never land in content waiting invisibly for a scroll.
    const focus = (event: FocusEvent) => {
      const group = (event.target as HTMLElement).closest<HTMLElement>("[data-home-reveal-group]");
      if (group && scope.contains(group) && targets(group).some(target => target.dataset.homeRevealState === "pending")) show(group, false);
    };
    const reduceMotion = () => {
      if (!media.matches) return;
      groups.forEach(group => show(group, false));
      observer?.disconnect();
    };
    scope.addEventListener("focusin", focus);
    media.addEventListener("change", reduceMotion);
    return () => {
      observer?.disconnect();
      scope.removeEventListener("focusin", focus);
      media.removeEventListener("change", reduceMotion);
    };
  }, [locale]);

  return <div ref={root} className={styles.scope} data-home-scroll>{children}</div>;
}
