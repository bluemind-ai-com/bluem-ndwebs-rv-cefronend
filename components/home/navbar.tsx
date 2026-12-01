"use client";

import Link from "next/link";
import { Check, ChevronDown, Globe2, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandLockup } from "../brand-lockup";
import { useLocalization, type Locale } from "../localization-provider";
import { publicNavigationLinks } from "../public-navigation";
import styles from "./home.module.css";
import TextActionLabel from "../text-action-label";

const languageUi = {
  en: { selected: "Selected language: ", languages: "Languages", openMenu: "Open menu", closeMenu: "Close menu", mainNavigation: "Main navigation", menu: "Menu" },
  sv: { selected: "Valt språk: ", languages: "Språk", openMenu: "Öppna meny", closeMenu: "Stäng meny", mainNavigation: "Huvudnavigation", menu: "Meny" },
  ar: { selected: "اللغة المختارة: ", languages: "اللغات", openMenu: "فتح القائمة", closeMenu: "إغلاق القائمة", mainNavigation: "التنقل الرئيسي", menu: "القائمة" },
} as const;
const TEST_SITE = process.env.NEXT_PUBLIC_TEST_SITE === "true";

type DesktopMenuId = "services" | "pricing" | "company";

const desktopNavGroups: ReadonlyArray<{ id: DesktopMenuId; label: string; hrefs: readonly string[] }> = [
  { id: "services", label: "Services", hrefs: ["/services", "/templates"] },
  { id: "pricing", label: "Pricing", hrefs: ["/quote", "/care"] },
  { id: "company", label: "Company", hrefs: ["/about", "/how-we-work", "/contact", "/faq", "/security"] },
];

function publicLabel(href: string) {
  return publicNavigationLinks.find(([candidate]) => candidate === href)?.[1] ?? href;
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

export default function Navbar({ activePath = "/", menuOpen = false, onMenuOpenChange = () => {} }: NavbarProps) {
  const { locale, languages, setLocale } = useLocalization();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const languageToggleRef = useRef<HTMLButtonElement>(null);
  const languageRef = useRef<HTMLDivElement>(null);
  const dropdownCloseTimer = useRef<number | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<DesktopMenuId | null>(null);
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
    links[Math.max(0, Math.min(index, links.length - 1))]?.focus();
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
    <header ref={headerRef} className={styles.header} data-scrolled={scrolled} data-menu-open={TEST_SITE && menuOpen ? "true" : undefined} onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        onMenuOpenChange(false);
        toggleRef.current?.focus();
      }
    }}>
      <div className={styles.headerInner}>
        <Link className={styles.brand} href="/" aria-label="BlueMind Web Service home" onClick={() => { onMenuOpenChange(false); setLanguageOpen(false); }}><BrandLockup className={styles.headerBrand} logoClassName={styles.brandLogo} serviceClassName={styles.mobileService} priority solidLogo /></Link>
        <nav className={styles.desktopNav} aria-label={languageText.mainNavigation}>
          {desktopNavGroups.map((group) => {
            const open = activeDropdown === group.id;
            return (
              <div
                key={group.id}
                className={styles.desktopNavGroup}
                onMouseEnter={() => openDropdown(group.id)}
                onMouseLeave={scheduleDropdownClose}
                onFocus={clearDropdownTimer}
              >
                <button
                  id={`desktop-nav-trigger-${group.id}`}
                  className={styles.desktopNavButton}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  onFocus={() => openDropdown(group.id)}
                  onClick={() => open ? setActiveDropdown(null) : openDropdown(group.id)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      const focusIndex = event.key === "ArrowUp" ? group.hrefs.length - 1 : 0;
                      openDropdown(group.id);
                      window.setTimeout(() => focusDropdownItem(group.id, focusIndex), 80);
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      setActiveDropdown(null);
                    }
                  }}
                >
                  <span>{group.label}</span>
                  <ChevronDown className={styles.desktopNavChevron} size={14} aria-hidden="true" />
                </button>
                <div id={`desktop-dropdown-${group.id}`} className={styles.desktopDropdown} role="menu" aria-label={group.label} data-open={open} onMouseEnter={clearDropdownTimer} onKeyDown={(event) => {
                  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'));
                  const index = links.indexOf(document.activeElement as HTMLAnchorElement);
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const next = event.key === "ArrowDown" ? (index + 1) % links.length : (index + links.length - 1) % links.length;
                    links[next]?.focus();
                  } else if (event.key === "Home" || event.key === "End") {
                    event.preventDefault();
                    links[event.key === "Home" ? 0 : links.length - 1]?.focus();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setActiveDropdown(null);
                    document.getElementById(`desktop-nav-trigger-${group.id}`)?.focus();
                  }
                }}>
                  {group.hrefs.map((href) => {
                    const current = pathMatches(href, activePath);
                    return <Link key={href} href={href} role="menuitem" className={styles.desktopDropdownLink} aria-current={current ? "page" : undefined} onClick={() => { clearDropdownTimer(); setActiveDropdown(null); }}>{publicLabel(href)}</Link>;
                  })}
                </div>
              </div>
            );
          })}
          <Link className={styles.desktopNavLink} href="/ask-ai" aria-current={pathMatches("/ask-ai", activePath) ? "page" : undefined}>{publicLabel("/ask-ai")}</Link>
        </nav>
        <div className={styles.headerControls}>
          <div className={styles.languageSelector} ref={languageRef} data-no-translate>
            <button ref={languageToggleRef} className={styles.languageButton} type="button" aria-label={`${languageText.selected}${selectedLanguage.nativeName}`} aria-haspopup="menu" aria-controls="header-languages" aria-expanded={languageOpen} onClick={() => { setLanguageOpen((open) => !open); onMenuOpenChange(false); }} onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setLanguageOpen(true); onMenuOpenChange(false); }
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
          <button ref={toggleRef} className={styles.menuToggle} type="button" aria-label={languageText.openMenu} aria-expanded={menuOpen} aria-controls="site-navigation-panel" data-expanded={menuOpen} onClick={() => { onMenuOpenChange(!menuOpen); setLanguageOpen(false); }}>
            <span className={styles.menuLabel} aria-hidden="true"><TextActionLabel enabled={textEffects} underline={false}>{languageText.menu}</TextActionLabel></span>
            <span className={styles.menuSymbol} aria-hidden="true">
              <Menu className={styles.desktopMenuIcon} size={20} />
              <span className={styles.compactMenuIcon}><i /><i /><i /></span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}


