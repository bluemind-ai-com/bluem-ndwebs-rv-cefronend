import styles from "./bluemind-ai-artwork.module.css";

export default function BlueMindAiArtwork({ variant = "menu" }: { variant?: "menu" | "page" }) {
  return (
    <div className={`${styles.artwork} ${variant === "page" ? styles.large : styles.menu}`} role="img" aria-label="BlueMind AI - Plan your website with BlueMind AI" data-no-translate dir="ltr">
      <div className={styles.text} aria-hidden="true">
        <span className={styles.title}>BlueMind AI</span>
        <span className={styles.subtitle}>Plan your website with BlueMind AI</span>
      </div>
    </div>
  );
}
