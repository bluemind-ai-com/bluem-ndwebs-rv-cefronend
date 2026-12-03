"use client";

import { Database, FileText, KeyRound, LockKeyhole, Monitor, RefreshCw, ShieldCheck, UserRound, UserRoundCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import HomeScrollReveal from "../../components/home/home-scroll-reveal";
import { useLocalization } from "../../components/localization-provider";
import { securityCopy, type SecurityGroupCopy } from "./copy";
import styles from "./security-page.module.css";

function DataIllustration() {
  return <div className={`${styles.diagram} ${styles.dataDiagram}`} aria-hidden="true">
    <span className={styles.diagramGlow} />
    <span className={`${styles.diagramLine} ${styles.dataLineOne}`} />
    <span className={`${styles.diagramLine} ${styles.dataLineTwo}`} />
    <span className={styles.storageBlock}>
      <span className={styles.storageTop}><Database size={26} strokeWidth={1.5} /></span>
      <span className={styles.storageRow}><FileText size={19} strokeWidth={1.5} /><i /></span>
      <span className={styles.storageRow}><FileText size={19} strokeWidth={1.5} /><i /></span>
      <span className={styles.storageRow}><FileText size={19} strokeWidth={1.5} /><i /></span>
    </span>
    <span className={`${styles.diagramBadge} ${styles.diagramBadgePrimary}`}><ShieldCheck size={31} strokeWidth={1.5} /></span>
    <span className={`${styles.diagramBadge} ${styles.diagramBadgeSecondary}`}><LockKeyhole size={25} strokeWidth={1.5} /></span>
  </div>;
}

function AccessIllustration() {
  return <div className={`${styles.diagram} ${styles.accessDiagram}`} aria-hidden="true">
    <span className={styles.diagramGlow} />
    <span className={`${styles.accessLine} ${styles.accessLineOne}`} />
    <span className={`${styles.accessLine} ${styles.accessLineTwo}`} />
    <span className={`${styles.accessLine} ${styles.accessLineThree}`} />
    <span className={`${styles.accessNode} ${styles.accessHub}`}><UserRound size={35} strokeWidth={1.45} /></span>
    <span className={`${styles.accessNode} ${styles.accessNodeOne}`}><KeyRound size={24} strokeWidth={1.45} /></span>
    <span className={`${styles.accessNode} ${styles.accessNodeTwo}`}><UserRoundCheck size={24} strokeWidth={1.45} /></span>
    <span className={`${styles.accessNode} ${styles.accessNodeThree}`}><EyeIcon size={24} strokeWidth={1.45} /></span>
  </div>;
}

function EyeIcon(props: { size: number; strokeWidth: number }) {
  return <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={props.strokeWidth} strokeLinecap="round" strokeLinejoin="round"><path d="M2.1 12s3.5-6 9.9-6 9.9 6 9.9 6-3.5 6-9.9 6-9.9-6-9.9-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>;
}

function RecoveryIllustration() {
  return <div className={`${styles.diagram} ${styles.recoveryDiagram}`} aria-hidden="true">
    <span className={styles.diagramGlow} />
    <span className={styles.screenFrame}><Monitor size={66} strokeWidth={1.35} /><span className={styles.screenBars}><i /><i /><i /></span></span>
    <span className={`${styles.recoveryLine} ${styles.recoveryLineOne}`} />
    <span className={`${styles.recoveryLine} ${styles.recoveryLineTwo}`} />
    <span className={styles.recoveryArrow}><RefreshCw size={42} strokeWidth={1.35} /></span>
    <span className={styles.backupBlock}><Database size={35} strokeWidth={1.35} /><span><i /><i /><i /></span></span>
    <span className={styles.recoveryPoint}><span /></span>
  </div>;
}

function GroupIllustration({ kind }: { kind: SecurityGroupCopy["illustration"] }) {
  if (kind === "data") return <DataIllustration />;
  if (kind === "access") return <AccessIllustration />;
  return <RecoveryIllustration />;
}

export default function SecurityPage() {
  const { locale } = useLocalization();
  const text = securityCopy[locale];

  return (
    <HomeScrollReveal>
    <main className={styles.page} dir={locale === "ar" ? "rtl" : "ltr"} data-no-translate data-security-page="true">
      <section className={styles.hero} aria-labelledby="security-title" data-security-entry>
        <div className={styles.heroVisual} aria-hidden="true">
          <Image className={styles.securityLogo} src="/images/security/blue-shield.png" alt="" width={1280} height={1280} priority />
        </div>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>{text.eyebrow}</p>
          <h1 id="security-title">{text.title}</h1>
          <p className={styles.description}>{text.description}</p>
        </div>
      </section>
      <div className={styles.groupsSection}>
        {text.groups.map((group, index) => (
          <section className={styles.securityGroup} key={index} aria-labelledby={`security-group-${index}`}>
            <div className={group.illustration ? styles.groupMain : styles.reading}>
              <div className={group.illustration ? styles.groupCopy : undefined}
                data-home-reveal-group={`security-copy-${index}`}
                data-home-reveal={group.illustration ? (locale === "ar" ? "right" : "left") : "up"}>
                <h2 id={`security-group-${index}`}>{group.title}</h2>
                {group.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              </div>
              {group.illustration && <div className={styles.groupIllustration}
                data-home-reveal-group={`security-illustration-${index}`}
                data-home-reveal={locale === "ar" ? "left" : "right"}><GroupIllustration kind={group.illustration} /></div>}
            </div>
          </section>
        ))}
        <section className={styles.securityGroup} aria-labelledby="security-report">
          <div className={styles.reading} data-home-reveal-group="security-report" data-home-reveal="up">
            <h2 id="security-report">{text.report.title}</h2>
            {text.report.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            <p><a className={styles.email} href="mailto:contact@bluemindwebservice.com" dir="ltr">contact@bluemindwebservice.com</a></p>
            <Link className={styles.contactButton} href="/contact">{text.report.contact}</Link>
          </div>
        </section>
      </div>
    </main>
    </HomeScrollReveal>
  );
}
