import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BlueMindAiArtwork from "../../components/bluemind-ai-artwork";
import styles from "./page.module.css";

export const metadata = {
  title: "About BlueMind AI",
  robots: { index: false, follow: false },
};

export default function AboutBlueMindAiPage() {
  return (
    <article className={styles.page} data-no-translate dir="ltr">
      <Link className={styles.back} href="/">
        <ArrowLeft size={18} aria-hidden="true" />
        Back to homepage
      </Link>
      <h1>BlueMind AI</h1>
      <p className={styles.subtitle}>Plan your website with BlueMind AI.</p>
      <div className={styles.artwork}>
        <BlueMindAiArtwork variant="page" />
      </div>
      <p className={styles.description}>
        BlueMind AI helps you organise your ideas, explore our services, and choose what suits your project. It collects your requirements and passes them to our team to design and build your website.
      </p>
    </article>
  );
}
