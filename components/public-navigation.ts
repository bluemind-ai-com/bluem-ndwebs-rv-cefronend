import type { Locale } from "./localization-provider";

/**
 * Public destinations shared by the main menu and the AI workspace menu.
 * Hidden review/work routes intentionally do not belong to this list.
 */
export const publicNavigationLinks = [
  ["/", "Home"],
  ["/ask-ai", "BlueMind AI"],
  ["/about", "About Us"],
  ["/how-we-work", "How We Work"],
  ["/services", "Services"],
  ["/templates", "Website Templates"],
  ["/care", "Subscriptions"],
  ["/contact", "Contact Us"],
  ["/quote", "Pricing"],
  ["/security", "Security"],
  ["/faq", "FAQ"],
] as const;

export const publicNavigationLabels: Record<Locale, readonly string[]> = {
  en: ["Home", "BlueMind AI", "About Us", "How We Work", "Services", "Website Templates", "Subscriptions", "Contact Us", "Pricing", "Security", "FAQ"],
  sv: ["Hem", "BlueMind AI", "Om oss", "Så arbetar vi", "Tjänster", "Webbplatsmallar", "Prenumerationer", "Kontakta oss", "Priser", "Säkerhet", "Vanliga frågor"],
  ar: ["الرئيسية", "BlueMind AI", "من نحن", "كيف نعمل", "الخدمات", "قوالب المواقع", "الاشتراكات", "تواصل معنا", "الأسعار", "الأمان", "الأسئلة الشائعة"],
};
