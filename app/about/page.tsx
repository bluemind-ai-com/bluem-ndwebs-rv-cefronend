"use client";

import Link from "next/link";
import HomeScrollReveal from "../../components/home/home-scroll-reveal";
import { useLocalization } from "../../components/localization-provider";
import homeStyles from "../../components/home/home.module.css";
import pageStyles from "../../components/page-identity.module.css";
import { aboutCopy } from "./about-copy";
import styles from "./about.module.css";

export default function AboutPage() {
  const { locale } = useLocalization();
  const text = aboutCopy[locale];
  return (
    <div id="top" className={`about-page ${homeStyles.home} ${pageStyles.page} ${styles.page}`} data-no-translate dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={`${pageStyles.body} ${styles.body}`}>
        <div className={`${homeStyles.container} ${pageStyles.content} ${styles.content}`}>
          <header className={styles.intro} data-about-entry>
            <h1>{text.title}</h1>
            <p>{text.intro}</p>
          </header>

          <HomeScrollReveal>
            <div className={styles.textSections}>
              {text.sections.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  className={styles.section}
                  data-home-reveal-group={section.id}
                  data-home-reveal={(index === 0) !== (locale === "ar") ? "left" : "right"}
                  aria-labelledby={`${section.id}-title`}
                >
                  <div className={styles.sectionCopy}>
                    <h2 id={`${section.id}-title`}>{section.title}</h2>
                    <p>{section.description}</p>
                  </div>
                </section>
              ))}
            </div>
          </HomeScrollReveal>
          <div className={styles.nextStep}>
            <Link href="/how-we-work">{text.link}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
