"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import BlueMindAiArtwork from "../../components/bluemind-ai-artwork";
import HomeScrollReveal from "../../components/home/home-scroll-reveal";
import { useLocalization } from "../../components/localization-provider";
import { contactConfig } from "../contact/contact-config";
import { learnMoreCopy } from "./copy";
import styles from "./page.module.css";

export default function AboutBlueMindAiContent() {
  const { locale } = useLocalization();
  const text = learnMoreCopy[locale];
  const rtl = locale === "ar";
  const BackArrow = rtl ? ArrowRight : ArrowLeft;

  return (
    <article className={`learn-ai-page ${styles.page}`} data-no-translate dir={rtl ? "rtl" : "ltr"}>
      <div data-learn-ai-entry>
        <Link className={styles.back} href="/">
          <BackArrow size={18} aria-hidden="true" />{text.back}
        </Link>
        <h1>BlueMind AI</h1>
        <p className={styles.subtitle}>{text.subtitle}</p>
        <div className={styles.artwork}><BlueMindAiArtwork variant="page" /></div>
      </div>
      <HomeScrollReveal>
        <div className={styles.reading}>
          <p className={styles.description} data-home-reveal-group="learn-ai-intro" data-home-reveal="left">{text.intro}</p>
          {text.sections.map(section => (
            <section key={section.id} className={styles.section} aria-labelledby={`learn-ai-${section.id}`}>
              <h2 id={`learn-ai-${section.id}`} data-home-reveal-group={`learn-ai-${section.id}-title`} data-home-reveal="left">{section.title}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index} data-home-reveal-group={`learn-ai-${section.id}-${index}`} data-home-reveal="left">{paragraph}</p>
              ))}
              <p className={styles.resource} data-home-reveal-group={`learn-ai-${section.id}-link`} data-home-reveal="left">
                {section.id === "help"
                  ? <Link href="/care">{text.careLink}</Link>
                  : <a href={`mailto:${contactConfig.email}`}>{text.emailLink}</a>}
              </p>
            </section>
          ))}
        </div>
      </HomeScrollReveal>
    </article>
  );
}
