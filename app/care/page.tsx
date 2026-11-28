import type { Metadata } from "next";
import homeStyles from "../../components/home/home.module.css";
import pageStyles from "../../components/page-identity.module.css";
import CareSubscriptionFlow from "./care-subscription-flow";
import styles from "./care.module.css";

export const metadata: Metadata = {
  title: "Subscriptions | BlueMind Web Service",
  description: "Explore BlueMind website care subscriptions and their available plans.",
};

export default function CarePage() {
  return <div id="top" className={`${homeStyles.home} ${pageStyles.page}`}>
    <div className={pageStyles.body}>
      <div className={`${homeStyles.container} ${pageStyles.content}`}>
        <div className={`${pageStyles.intro} ${pageStyles.enter} ${styles.intro}`}>
          <h1>Subscriptions</h1>
          <p>We take care of your website, so you can focus on your business.</p>
        </div>
        <CareSubscriptionFlow />
      </div>
    </div>
  </div>;
}
