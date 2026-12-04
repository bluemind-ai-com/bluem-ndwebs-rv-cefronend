"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, type ReactNode } from "react";
import { Home, Tags, CreditCard, BriefcaseBusiness, LayoutGrid, ListChecks, CircleUserRound, Mail, CircleHelp, ShieldCheck, Sparkles, X } from "lucide-react";
import { useMobileChatMenu } from "../app/ask-ai/use-mobile-chat-menu";
import { BrandLockup } from "./brand-lockup";
import { useLocalization } from "./localization-provider";
import { publicNavigationLabels, publicNavigationLinks } from "./public-navigation";
import styles from "./mobile-site-navigation.module.css";

const links = [["/", Home], ["/quote", Tags], ["/care", CreditCard], ["/services", BriefcaseBusiness], ["/templates", LayoutGrid], ["/how-we-work", ListChecks], ["/about", CircleUserRound], ["/contact", Mail], ["/faq", CircleHelp], ["/security", ShieldCheck], ["/ask-ai", Sparkles]] as const;
const copy = { en: { close: "Close menu", navigation: "Main navigation" }, sv: { close: "Stäng meny", navigation: "Huvudnavigation" }, ar: { close: "إغلاق القائمة", navigation: "التنقل الرئيسي" } };

export default function MobileSiteNavigation({ pathname, children }: { pathname: string; children: (menu: { open: boolean; setOpen: (open: boolean) => void }) => ReactNode }) {
  const { locale, translate } = useLocalization();
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef({ x: 0, y: 0 });
  const restoreScroll = useRef(false);
  const previousPath = useRef(pathname);
  const motion = useMobileChatMenu(true, root, "right");
  const setOpen = useCallback((open: boolean) => {
    if (!open) { motion.close(); return; }
    scroll.current = { x: window.scrollX, y: window.scrollY };
    root.current?.style.setProperty("--site-menu-scroll", `${scroll.current.y}px`);
    motion.trigger.current = root.current?.querySelector<HTMLButtonElement>('[data-site-menu-trigger]') || null;
    motion.open();
  }, [motion.close, motion.open, motion.trigger]);

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    scroll.current = { x: 0, y: 0 };
    motion.reset(false);
  }, [pathname, motion.reset]);
  useLayoutEffect(() => {
    if (!motion.active || !matchMedia("(max-width: 767px)").matches) return;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!theme) return;
    const previous = theme.content;
    const surface = getComputedStyle(document.documentElement).getPropertyValue("--site-menu-surface").trim();
    theme.content = surface;
    return () => {
      // Navigation may already have installed the destination page's theme.
      if (theme.content === surface) theme.content = previous;
    };
  }, [motion.active]);
  useLayoutEffect(() => {
    if (!motion.active) {
      // The fixed panel has now left the layout; restore after that DOM commit.
      if (restoreScroll.current) window.scrollTo(scroll.current.x, scroll.current.y);
      restoreScroll.current = false;
      return;
    }
    restoreScroll.current = true;
    const body = document.body;
    const html = document.documentElement;
    const saved = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: html.style.overflow, behavior: html.style.scrollBehavior };
    html.style.scrollBehavior = "auto";
    html.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scroll.current.y}px`;
    body.style.width = "100%";
    return () => {
      body.style.position = saved.position;
      body.style.top = saved.top;
      body.style.width = saved.width;
      html.style.overflow = saved.overflow;
      window.scrollTo(scroll.current.x, scroll.current.y);
      html.style.scrollBehavior = saved.behavior;
    };
  }, [motion.active]);

  return <div ref={root} className={styles.root} data-site-menu={motion.phase} data-active={motion.active}>
    <div ref={motion.menu} id="mobile-site-navigation" className={styles.menu} role="dialog" aria-modal={motion.expanded || undefined} aria-label={copy[locale].navigation} aria-hidden={!motion.expanded} inert={!motion.expanded} dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={styles.top}>
        <Link href="/" aria-label="BlueMind Web Service home" onClick={motion.close} className={styles.brand}><BrandLockup solidLogo className={styles.lockup} logoClassName={styles.logo} serviceClassName={styles.service} textClassName={styles.brandText} /></Link>
        <button type="button" className={styles.close} aria-label={copy[locale].close} onClick={motion.close}><X size={20} aria-hidden="true" /></button>
      </div>
      <nav className={styles.links} aria-label={copy[locale].navigation}>
        {links.map(([href, Icon]) => {
          const index = publicNavigationLinks.findIndex(([path]) => path === href);
          const label = href === "/templates" ? translate("Website Concepts") : publicNavigationLabels[locale][index];
          return <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={motion.close}><Icon size={20} aria-hidden="true" /><span>{label}</span></Link>;
        })}
      </nav>
    </div>
    <div ref={motion.panel} className={styles.panel} onTransitionEnd={motion.transitionEnd}>
      <div className={styles.content} inert={motion.active} aria-hidden={motion.active || undefined}>
        {children({ open: motion.expanded, setOpen })}
      </div>
      <button className={styles.scrim} type="button" aria-label={copy[locale].close} tabIndex={-1} aria-hidden={!motion.active} disabled={!motion.active} {...motion.scrimProps} />
    </div>
  </div>;
}
