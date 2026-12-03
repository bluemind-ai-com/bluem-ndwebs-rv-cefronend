import type { Metadata, Viewport } from "next";
import ProjectShowcase from "../../components/home/project-showcase";
import styles from "../../components/home/home.module.css";

export const viewport: Viewport = { themeColor: "#174a87" };

export const metadata: Metadata = {
  title: "Website Concepts | BlueMind Web Service",
  description: "Explore original, interactive website concepts across different industries.",
};

export default function TemplatesPage() {
  return <div data-templates-page="true" className={`${styles.home} ${styles.templatesPage}`}><ProjectShowcase headingAs="h1" compactIntro /></div>;
}
