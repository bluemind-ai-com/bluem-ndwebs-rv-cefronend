import Hero from "../components/home/hero";
import styles from "../components/home/home.module.css";
import WhatWeDo from "../components/home/what-we-do";
import HomeFaq from "../components/home/home-faq";
import SiteFooter from "../components/site-footer";
import testEndStyles from "../components/home/test-home-end.module.css";
import HomeScrollReveal from "../components/home/home-scroll-reveal";

export default function HomePage() {
  return <>
    <div id="top" className={`home-page ${styles.home}`}>
      <Hero />
      <HomeScrollReveal>
        <WhatWeDo />
        <div className={testEndStyles.endFlow} data-home-end-flow>
          <HomeFaq />
          <SiteFooter textEffects />
        </div>
      </HomeScrollReveal>
    </div>
  </>;
}
