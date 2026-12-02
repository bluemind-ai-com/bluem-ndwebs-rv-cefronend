"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useLocalization } from "../localization-provider";
import TextActionLabel from "../text-action-label";
import { AiComingSoonLink, ComingSoonLink } from "../ai-coming-soon";
import { whatWeBuildCopy } from "./what-we-build-copy";
import BlueMindAiDemo from "./bluemind-ai-demo";
import CategoryDemoViewer from "./category-demo";
import { demoCategories, type DemoCategoryId } from "./category-demo-data";
import styles from "./what-we-do.module.css";

const titles = { en: "What We Do", ar: "شو منعمل؟", sv: "Vad vi gör" } as const;
const subtitles = { en: "We build websites for your business.", ar: "نبني مواقع إلكترونية لشركتك.", sv: "Vi bygger webbplatser för ditt företag." } as const;
const introCtas = { en: "Get started today", ar: "ابدأ اليوم", sv: "Kom igång idag" } as const;
const exampleTitles = { en: "Website Examples", ar: "\u0623\u0645\u062b\u0644\u0629 \u0645\u0648\u0627\u0642\u0639", sv: "Exempel p\u00e5 webbplatser" } as const;
const exampleDescriptions = {
  en: "We built these examples so you can try them. Choose one to explore.",
  ar: "صمّمنا هالنماذج حتى تقدر تجرّبها. اختَر واحد وشوف كيف بيشتغل.",
  sv: "Vi har byggt de här exemplen så att du kan testa dem. Välj ett och prova.",
} as const;

export default function WhatWeDo() {
  const { locale } = useLocalization();
  const text = whatWeBuildCopy[locale];
  const [selectedCategory, setSelectedCategory] = useState<DemoCategoryId | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const closeDemo = useCallback(() => {
    setSelectedCategory(null);
    opener.current?.focus({ preventScroll: true });
  }, []);

  return <section className={styles.section} data-what-we-do data-no-translate dir={locale === "ar" ? "rtl" : "ltr"} aria-labelledby="what-we-do-title">
    <div className={styles.inner}>
      <div className={styles.intro}>
        <div className={styles.introCopy}>
          <h2 id="what-we-do-title" className={styles.title}>{titles[locale]}</h2>
          <p className={styles.subtitle}>{subtitles[locale]}</p>
          <ComingSoonLink href="/quote" kind="pricing" className={styles.introCta}><TextActionLabel light underline={false}>{introCtas[locale]}</TextActionLabel></ComingSoonLink>
        </div>
        <div className={styles.folioArtwork} data-folio-devices dir="ltr">
          <Image src="/images/folio-books/folio-books-devices.webp" alt={text.desktop} width={1536} height={1024} sizes="(max-width: 620px) calc(100vw - 40px), 650px" priority />
        </div>
      </div>
      <div className={styles.examplesCard} data-demo-examples>
        <h3 className={styles.examplesTitle}>{exampleTitles[locale]}</h3>
        <p className={styles.examplesDescription} data-demo-description>{exampleDescriptions[locale]}</p>
        <div className={styles.types} aria-label={exampleTitles[locale]} data-demo-categories>
          {demoCategories.map(category => <button
            key={category.id}
            ref={element => { if (selectedCategory === category.id) opener.current = element; }}
            type="button"
            className={styles.typeButton}
            data-demo-category={category.id}
            data-active={selectedCategory === category.id}
            aria-pressed={selectedCategory === category.id}
            onClick={(event) => { opener.current = event.currentTarget; setSelectedCategory(category.id); }}
          >
            <span>{category.label[locale]}</span>
          </button>)}
        </div>
      </div>
      <p className={styles.features}>{text.features}</p>
      <div className={styles.invitation}>
        <p className={styles.invitationTitle}>{text.invitationTitle}</p>
        <p className={styles.invitationBody}>{text.invitationBody}</p>
      </div>
      <AiComingSoonLink href="/ask-ai?source=what-we-build&new=1" className={styles.cta}><TextActionLabel light underline={false}>{text.cta}</TextActionLabel><ArrowUpRight size={18} aria-hidden="true" /></AiComingSoonLink>
    </div>
    <BlueMindAiDemo />
    {selectedCategory && <CategoryDemoViewer category={selectedCategory} onClose={closeDemo} />}
  </section>;
}

