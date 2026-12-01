"use client";

import Link from "next/link";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandLockup } from "../brand-lockup";
import { useLocalization, type Locale } from "../localization-provider";
import { publicNavigationLabels, publicNavigationLinks } from "../public-navigation";
import styles from "./home.module.css";
import TextActionLabel from "../text-action-label";

const languageUi = {
  en: { selected: "Selected language: ", languages: "Languages", openMenu: "Open menu", closeMenu: "Close menu", mainNavigation: "Main navigation", menu: "Menu" },
  sv: { selected: "Valt språk: ", languages: "Språk", openMenu: "Öppna meny", closeMenu: "Stäng meny", mainNavigation: "Huvudnavigation", menu: "Meny" },
  ar: { selected: "اللغة المختارة: ", languages: "اللغات", openMenu: "فتح القائمة", closeMenu: "إغلاق القائمة", mainNavigation: "التنقل الرئيسي", menu: "القائمة" },
} as const;

type DesktopMenuId = "services" | "pricing" | "company";

const desktopNavGroups: ReadonlyArray<{ id: DesktopMenuId; label: string; hrefs: readonly string[] }> = [
  { id: "services", label: "Services", hrefs: ["/services", "/templates", "/ask-ai"] },
  { id: "pricing", label: "Pricing & Plans", hrefs: ["/quote", "/care"] },
  { id: "company", label: "Company & Help", hrefs: ["/about", "/how-we-work", "/contact", "/faq", "/security"] },
];

const groupLabels: Record<Locale, readonly string[]> = {
  en: desktopNavGroups.map(group => group.label),
  sv: ["Tjänster", "Priser & abonnemang", "Företag & hjälp"],
  ar: ["الخدمات", "الأسعار والخطط", "الشركة والمساعدة"],
};
const noop = () => {};

function publicLabel(href: string, locale: Locale) {
  const index = publicNavigationLinks.findIndex(([candidate]) => candidate === href);
  return publicNavigationLabels[locale][index] ?? href;
}

function pathMatches(href: string, activePath: string) {
  if (href === "/templates") return activePath === href || activePath.startsWith(`${href}/`);
  return activePath === href;
}

type NavbarProps = {
  activePath?: string;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
};

export default function Navbar({ activePath = "/", onMenuOpenChange = noop }: NavbarProps) {
  const { locale, languages, setLocale } = useLocalization();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const languageToggleRef = useRef<HTMLButtonElement>(null);
  const languageRef = useRef<HTMLDivElement>(null);
  const dropdownCloseTimer = useRef<number | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<DesktopMenuId | null>(null);
  const [panelIndex, setPanelIndex] = useState(0);
  const [switching, setSwitching] = useState(false);
  const selectedLanguage = languages.find((language) => language.code === locale) ?? languages[0];
  const languageText = languageUi[locale];
  const textEffects = activePath === "/";

  const clearDropdownTimer = () => {
    if (dropdownCloseTimer.current === null) return;
    window.clearTimeout(dropdownCloseTimer.current);
    dropdownCloseTimer.current = null;
  };

  const openDropdown = (id: DesktopMenuId) => {
    clearDropdownTimer();
    setLanguageOpen(false);
    onMenuOpenChange(false);
    setSwitching(activeDropdown !== null);
    setPanelIndex(desktopNavGroups.findIndex(group => group.id === id));
    setActiveDropdown(id);
  };

  const scheduleDropdownClose = () => {
    clearDropdownTimer();
    dropdownCloseTimer.current = window.setTimeout(() => {
      dropdownCloseTimer.current = null;
      setActiveDropdown(null);
    }, 180);
  };

  const focusDropdownItem = (id: DesktopMenuId, index = 0) => {
    const menu = document.getElementById(`desktop-dropdown-${id}`);
    const links = menu ? Array.from(menu.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')) : [];
    links[Math.max(0, Math.min(index, links.length - 1))]?.focus({ preventScroll: true });
  };

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const updateHeight = () => document.documentElement.style.setProperty("--website-header-height", `${header.offsetHeight}px`);
    const updateScroll = () => setScrolled(window.scrollY > 8);
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    updateHeight();
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateScroll);
      document.documentElement.style.removeProperty("--website-header-height");
    };
  }, []);

  useEffect(() => {
    onMenuOpenChange(false);
    setLanguageOpen(false);
    clearDropdownTimer();
    setActiveDropdown(null);
    setScrolled(window.scrollY > 8);
  }, [activePath, onMenuOpenChange]);

  useEffect(() => () => clearDropdownTimer(), []);

  useEffect(() => {
    if (!activeDropdown) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setActiveDropdown(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const id = activeDropdown;
      setActiveDropdown(null);
      window.requestAnimationFrame(() => document.getElementById(`desktop-nav-trigger-${id}`)?.focus());
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activeDropdown]);

  useEffect(() => {
    if (!languageOpen) return;
    languageRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const closeLanguageMenu = (event: MouseEvent) => {
      if (languageRef.current?.contains(event.target as Node)) return;
      setLanguageOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setLanguageOpen(false);
      languageToggleRef.current?.focus();
    };
    document.addEventListener("mousedown", closeLanguageMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeLanguageMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [languageOpen]);

  return (
    <header ref={headerRef} className={styles.header} data-scrolled={scrolled} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        clearDropdownTimer();
        setActiveDropdown(null);
      }
    }}>
      <div className={styles.headerInner}>
        <Link className={styles.brand} href="/" aria-label="BlueMind Web Service home" onClick={() => { onMenuOpenChange(false); setLanguageOpen(false); }}><BrandLockup className={styles.headerBrand} logoClassName={styles.brandLogo} serviceClassName={styles.mobileService} priority solidLogo /></Link>
        <nav className={styles.desktopNav} aria-label={languageText.mainNavigation} dir="ltr" data-no-translate onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleDropdownClose(); }}>
          {desktopNavGroups.map((group, groupIndex) => {
            const open = activeDropdown === group.id;
            return (
                <button
                  key={group.id}
                  id={`desktop-nav-trigger-${group.id}`}
                  className={styles.desktopNavButton}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-controls={`desktop-dropdown-${group.id}`}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") openDropdown(group.id); }}
                  onClick={() => { clearDropdownTimer(); open ? setActiveDropdown(null) : openDropdown(group.id); }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      const focusIndex = event.key === "ArrowUp" ? group.hrefs.length - 1 : 0;
                      openDropdown(group.id);
                      window.requestAnimationFrame(() => focusDropdownItem(group.id, focusIndex));
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                      event.preventDefault();
                      const next = (groupIndex + (event.key === "ArrowRight" ? 1 : -1) + desktopNavGroups.length) % desktopNavGroups.length;
                      openDropdown(desktopNavGroups[next].id);
                      document.getElementById(`desktop-nav-trigger-${desktopNavGroups[next].id}`)?.focus();
                    }
                  }}
                >
                  <span>{groupLabels[locale][groupIndex]}</span>
                </button>
            );
          })}
        </nav>
        <div className={styles.desktopDropdown} data-open={activeDropdown !== null} data-switching={switching} data-index={panelIndex} inert={activeDropdown === null} onPointerEnter={clearDropdownTimer} onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleDropdownClose(); }} onFocus={clearDropdownTimer} data-no-translate>
          <div className={styles.dropdownViewport}>
            <div className={styles.dropdownTrack}>
              {desktopNavGroups.map((group) => (
                <div key={group.id} id={`desktop-dropdown-${group.id}`} className={styles.dropdownPage} role="menu" aria-labelledby={`desktop-nav-trigger-${group.id}`} aria-hidden={activeDropdown !== group.id} inert={activeDropdown !== group.id} dir={locale === "ar" ? "rtl" : "ltr"} onKeyDown={(event) => {
                  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'));
                  const index = links.indexOf(document.activeElement as HTMLAnchorElement);
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const next = event.key === "ArrowDown" ? (index + 1) % links.length : (index + links.length - 1) % links.length;
                    links[next]?.focus({ preventScroll: true });
                  } else if (event.key === "Home" || event.key === "End") {
                    event.preventDefault();
                    links[event.key === "Home" ? 0 : links.length - 1]?.focus({ preventScroll: true });
                  }
                }}>
                  {group.hrefs.map((href) => {
                    const current = pathMatches(href, activePath);
                    return <Link key={href} href={href} role="menuitem" className={styles.desktopDropdownLink} aria-current={current ? "page" : undefined} onClick={() => { clearDropdownTimer(); setActiveDropdown(null); }}>{publicLabel(href, locale)}</Link>;
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.headerControls}>
          <div className={styles.languageSelector} ref={languageRef} data-no-translate>
            <button ref={languageToggleRef} className={styles.languageButton} type="button" aria-label={`${languageText.selected}${selectedLanguage.nativeName}`} aria-haspopup="menu" aria-controls="header-languages" aria-expanded={languageOpen} onClick={() => { setLanguageOpen((open) => !open); onMenuOpenChange(false); clearDropdownTimer(); setActiveDropdown(null); }} onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setLanguageOpen(true); onMenuOpenChange(false); clearDropdownTimer(); setActiveDropdown(null); }
            }}>
              <Globe2 aria-hidden="true" className={styles.languageIcon} size={19} strokeWidth={1.6} />
              <span className={styles.languageShort}><TextActionLabel enabled={textEffects} underline={false}>{selectedLanguage.short}</TextActionLabel></span>
              <ChevronDown className={styles.languageChevron} aria-hidden="true" size={12} />
            </button>
            <div id="header-languages" className={styles.languageMenu} role="menu" aria-label={languageText.languages} data-open={languageOpen} inert={!languageOpen} onKeyDown={(event) => {
              const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
              if (!buttons.length) return;
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              let next: number;
              if (event.key === "ArrowDown") next = (index + 1) % buttons.length;
              else if (event.key === "ArrowUp") next = (index + buttons.length - 1) % buttons.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = buttons.length - 1;
              else return;
              event.preventDefault();
              buttons[next]?.focus();
            }}>
              {languages.map((language) => (
                <button
                  key={language.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={locale === language.code}
                  data-selected={locale === language.code}
                  onClick={() => {
                    setLocale(language.code as Locale);
                    setLanguageOpen(false);
                    languageToggleRef.current?.focus();
                  }}
                >
                  <span><TextActionLabel enabled={textEffects} underline={false}>{language.nativeName}</TextActionLabel></span>
                  {locale === language.code ? <Check size={15} aria-hidden="true" /> : <small>{language.short}</small>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}


