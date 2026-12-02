"use client";

import type { FaqItem } from "./faq-copy";
import type { CSSProperties } from "react";
import { useLocalization } from "../localization-provider";
import styles from "./faq-list.module.css";

export default function FaqList({
  id,
  items,
  title,
  subtitle,
  scrollReveal = false,
}: {
  id: string;
  items: FaqItem[];
  title: string;
  subtitle?: string;
  scrollReveal?: boolean;
}) {
  const { locale } = useLocalization();
  const direction = locale === "ar" ? "rtl" : "ltr";

  return (
    <section className={styles.faq} aria-labelledby={id} data-faq-list data-no-translate dir={direction}>
      <h2 id={id} data-home-reveal-group={scrollReveal ? "faq-title" : undefined} data-home-reveal={scrollReveal ? "left" : undefined}>{title}</h2>
      {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      <div className={styles.questions}>
        {items.map((item, index) => (
          <details key={item.question} data-home-reveal-group={scrollReveal ? `faq-row-${index + 1}` : undefined} data-home-reveal={scrollReveal ? "left" : undefined} style={scrollReveal ? { "--home-reveal-delay": `${(index + 1) * 80}ms` } as CSSProperties : undefined}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
