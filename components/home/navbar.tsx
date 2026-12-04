"use client";

import Link from "next/link";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BrandLockup } from "../brand-lockup";
import { useLocalization, type Locale } from "../localization-provider";
import { publicNavigationLabels, publicNavigationLinks } from "../public-navigation";
import styles from "./home.module.css";
import TextActionLabel from "../text-action-label";
import BlueMindAiArtwork from "../bluemind-ai-artwork";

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

const linkDescriptions: Record<string, Record<Locale, string>> = {
  "/services": { en: "See what we build.", sv: "Se vad vi bygger.", ar: "شوف شو منبني." },
  "/templates": { en: "Find your website style.", sv: "Hitta din webbplatsstil.", ar: "اختَر شكل موقعك." },
  "/ask-ai": { en: "Plan your website with AI.", sv: "Planera din webbplats med AI.", ar: "خطّط لموقعك مع مساعدنا." },
  "/quote": { en: "Get a website price.", sv: "Få ett pris för din webbplats.", ar: "اعرف سعر موقعك." },
  "/care": { en: "Keep your website updated.", sv: "Håll din webbplats uppdaterad.", ar: "خلّي موقعك محدّث." },
  "/about": { en: "Meet the BlueMind team.", sv: "Lär känna vårt team.", ar: "تعرّف على فريق BlueMind." },
  "/how-we-work": { en: "From idea to website.", sv: "Från idé till webbplats.", ar: "من فكرتك لموقع جاهز." },
  "/contact": { en: "Tell us about your project.", sv: "Berätta om ditt projekt.", ar: "احكي معنا عن مشروعك." },
  "/faq": { en: "Find helpful answers.", sv: "Hitta svar på dina frågor.", ar: "لاقي أجوبة لأسئلتك." },
  "/security": { en: "How we protect your data.", sv: "Så skyddar vi dina uppgifter.", ar: "اعرف كيف منحمي بياناتك." },
};

function publicLabel(href: string, locale: Locale) {
  const index = publicNavigationLinks.findIndex(([candidate]) => candidate === href);
  return publicNavigationLabels[locale][index] ?? href;
}

function pathMatches(href: string, activePath: string) {
  if (href === "/templates") return activePath === href || activePath.startsWith(`${href}/`);
  return activePath === href;
}

function visibleNavigationLinks(container: HTMLElement | null) {
  return container ? Array.from(container.querySelectorAll<HTMLAnchorElement>("a[href]"))
    .filter(link => link.getClientRects().length > 0) : [];
}

type NavbarProps = {
  activePath?: string;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
};

export default function Navbar({ activePath = "/", menuOpen = false, onMenuOpenChange = noop }: NavbarProps) {
  const { locale, languages, setLocale } = useLocalization();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const query = matchMedia("(max-width: 767px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const pendingDropdownFocus = useRef<number | null>(null);
  const pointerTypeRef = useRef("");
  const languageToggleRef = useRef<HTMLButtonElement>(null);
  const languageRef = useRef<HTMLDivElement>(null);
  const dropdownCloseTimer = useRef<number | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownPresent, setDropdownPresent] = useState(false);
  const selectedLanguage = languages.find((language) => language.code === locale) ?? languages[0];
  const languageText = languageUi[locale];
  const textEffects = activePath === "/";

  const clearDropdownTimer = () => {
    if (dropdownCloseTimer.current === null) return;
    window.clearTimeout(dropdownCloseTimer.current);
    dropdownCloseTimer.current = null;
  };

  const openDropdown = () => {
    if (matchMedia("(max-width: 767px)").matches) return;
    clearDropdownTimer();
    setLanguageOpen(false);
    onMenuOpenChange(false);
    setDropdownPresent(true);
    setDropdownOpen(true);
  };

  const scheduleDropdownClose = () => {
    clearDropdownTimer();
    dropdownCloseTimer.current = window.setTimeout(() => {
      dropdownCloseTimer.current = null;
      setDropdownOpen(false);
    }, 40);
  };

  useEffect(() => {
    if (dropdownOpen || !dropdownPresent) return;
    // Keep the closing panel hoverable so CSS can reverse its current transform.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setTimeout(() => setDropdownPresent(false), motion.matches ? 0 : 300);
    return () => window.clearTimeout(timer);
  }, [dropdownOpen, dropdownPresent]);

  const focusDropdownItem = (index = 0) => {
    const menu = document.getElementById("header-navigation");
    const links = visibleNavigationLinks(menu);
    links.at(index)?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    if (!dropdownOpen || pendingDropdownFocus.current === null) return;
    // Focus only after React removes inert from the newly opened panel.
    focusDropdownItem(pendingDropdownFocus.current);
    pendingDropdownFocus.current = null;
  }, [dropdownOpen]);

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
    setDropdownOpen(false);
    setScrolled(window.scrollY > 8);
  }, [activePath, onMenuOpenChange]);

  useEffect(() => () => clearDropdownTimer(), []);

  useEffect(() => {
    if (!dropdownOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setDropdownOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      clearDropdownTimer();
      setDropdownOpen(false);
      menuToggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [dropdownOpen]);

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
        setDropdownOpen(false);
      }
    }}>
      <div className={styles.headerInner} data-home-entry="header">
        <Link className={styles.brand} href="/" aria-label="BlueMind Web Service home" onClick={() => { onMenuOpenChange(false); setLanguageOpen(false); clearDropdownTimer(); setDropdownOpen(false); }}><BrandLockup className={styles.headerBrand} logoClassName={styles.brandLogo} textClassName={styles.headerBrandText} serviceClassName={styles.mobileService} priority solidLogo /></Link>
        <div className={styles.headerControls}>
          <div className={styles.languageSelector} ref={languageRef} data-no-translate>
            <button ref={languageToggleRef} className={styles.languageButton} type="button" aria-label={`${languageText.selected}${selectedLanguage.nativeName}`} aria-haspopup="menu" aria-controls="header-languages" aria-expanded={languageOpen} onClick={() => { setLanguageOpen((open) => !open); onMenuOpenChange(false); clearDropdownTimer(); setDropdownOpen(false); }} onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setLanguageOpen(true); onMenuOpenChange(false); clearDropdownTimer(); setDropdownOpen(false); }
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
          <button
            ref={menuToggleRef}
            className={styles.navigationToggle}
            type="button"
            aria-expanded={mobile ? menuOpen : dropdownOpen}
            aria-label={mobile ? (menuOpen ? languageText.closeMenu : languageText.openMenu) : undefined}
            aria-controls={mobile ? "mobile-site-navigation" : "header-navigation"}
            data-site-menu-trigger
            data-no-translate
            onPointerEnter={(event) => { if (event.pointerType === "mouse") openDropdown(); }}
            onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleDropdownClose(); }}
            onPointerDown={(event) => {
              pointerTypeRef.current = event.pointerType;
              if (mobile && event.pointerType === "mouse") { event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); }
            }}
            onClick={(event) => {
              clearDropdownTimer();
              if (mobile) { setLanguageOpen(false); setDropdownOpen(false); onMenuOpenChange(!menuOpen); return; }
              // A mouse click following hover should keep the newly opened panel open.
              if (event.detail > 0 && pointerTypeRef.current === "mouse") openDropdown();
              else if (dropdownOpen) setDropdownOpen(false);
              else openDropdown();
            }}
            onKeyDown={(event) => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault();
              if (mobile) { setLanguageOpen(false); onMenuOpenChange(true); return; }
              const focusIndex = event.key === "ArrowUp" ? -1 : 0;
              if (dropdownOpen) focusDropdownItem(focusIndex);
              else {
                pendingDropdownFocus.current = focusIndex;
                openDropdown();
              }
            }}
          >
            <span className={styles.navigationLabel}>{languageText.menu}</span>
            <ChevronDown className={styles.navigationChevron} size={16} aria-hidden="true" />
            <svg className={styles.mobileNavigationIcon} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M2 8H22M9 16H22" />
            </svg>
          </button>
        </div>
        <nav
          id="header-navigation"
          className={styles.desktopDropdown}
          aria-label={languageText.mainNavigation}
          data-open={dropdownOpen}
          data-present={dropdownPresent}
          inert={!dropdownPresent}
          data-no-translate
          onPointerEnter={(event) => { if (event.pointerType === "mouse") openDropdown(); }}
          onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleDropdownClose(); }}
          onFocus={clearDropdownTimer}
          onKeyDown={(event) => {
            const links = visibleNavigationLinks(event.currentTarget);
            const index = links.indexOf(document.activeElement as HTMLAnchorElement);
            let next: number;
            if (event.key === "ArrowDown") next = (index + 1) % links.length;
            else if (event.key === "ArrowUp") next = (index + links.length - 1) % links.length;
            else if (event.key === "Home") next = 0;
            else if (event.key === "End") next = links.length - 1;
            else return;
            event.preventDefault();
            links[next]?.focus({ preventScroll: true });
          }}
        >
          <div className={styles.dropdownClip}>
          <div className={styles.dropdownViewport} onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === "transform" && !dropdownOpen) setDropdownPresent(false);
          }}>
            {desktopNavGroups.map((group, index) => (
              <section key={group.id} className={styles.dropdownColumn} data-group={group.id} aria-labelledby={`header-heading-${group.id}`} dir={locale === "ar" ? "rtl" : "ltr"}>
                <h2 id={`header-heading-${group.id}`} className={styles.dropdownHeading}>{groupLabels[locale][index]}</h2>
                <ul className={styles.dropdownLinks}>
                  {group.hrefs.map((href) => (
                    <li key={href}><Link href={href} className={styles.desktopDropdownLink} aria-label={publicLabel(href, locale)} aria-current={pathMatches(href, activePath) ? "page" : undefined} onClick={() => { clearDropdownTimer(); setDropdownOpen(false); }}><span className={styles.dropdownLinkName}>{publicLabel(href, locale)}</span><span className={styles.dropdownLinkDescription}>{linkDescriptions[href][locale]}</span></Link></li>
                  ))}
                </ul>
              </section>
            ))}
            <aside className={styles.dropdownAdSlot} aria-label="BlueMind AI announcement" dir="ltr">
              <span className={styles.dropdownAdLabel}>Announcement</span>
              <BlueMindAiArtwork />
              <p className={styles.dropdownAdCopy}>Share your idea. Our team builds your website.</p>
              <div className={styles.dropdownAdLinks}>
                <Link href="/ask-ai" onClick={() => { clearDropdownTimer(); setDropdownOpen(false); }}>Try BlueMind AI <span aria-hidden="true">&#8250;</span></Link>
                <Link href="/about-bluemind-ai" onClick={() => { clearDropdownTimer(); setDropdownOpen(false); }}>Learn more <span aria-hidden="true">&#8250;</span></Link>
              </div>
            </aside>
          </div>
          </div>
        </nav>
      </div>
    </header>
  );
}


