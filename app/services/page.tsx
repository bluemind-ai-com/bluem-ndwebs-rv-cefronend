import HomeScrollReveal from "../../components/home/home-scroll-reveal";
import homeStyles from "../../components/home/home.module.css";
import pageStyles from "../../components/page-identity.module.css";
import { AiComingSoonLink } from "../../components/ai-coming-soon";
import styles from "./services.module.css";

const services = [
  { title: "Your Idea, Your Website", text: "Any idea you have, we can turn it into a website built around your vision." },
  { title: "No Technical Knowledge Needed", text: "You don’t need to know coding, design, or technical terms. Just tell us what you want." },
  { title: "Can’t Explain Your Idea?", text: "Use ChatGPT to help describe it, send us the result, and we’ll take it from there." },
  { title: "Fast Delivery", text: "Your website can be ready in as little as 5 days, depending on the project." },
  { title: "Everything Ready for You", text: "We handle the design, development, setup, pages, and links so you receive a website ready to use." },
  { title: "No Technical Headaches", text: "No coding. No complicated setup. You give us the direction, and we handle the technical work." },
] as const;

function PointList({ points }: { points: string[] }) {
  return <ul className={styles.pointList}>{points.map(point => <li key={point}>{point}</li>)}</ul>;
}

export default function ServicesPage() {
  return (
    <div id="top" className={`services-page ${homeStyles.home} ${pageStyles.page}`}>
      <div className={pageStyles.body}>
        <div id="services-reveal-root" className={`${homeStyles.container} ${pageStyles.content} ${styles.content}`}>
          <header className={styles.intro} data-services-entry>
            <h1>Services</h1>
            <div className={styles.introCopy} data-services-description>
              <p>We build websites that help you showcase your services, sell products, or take bookings online.</p>
            </div>
            <div className={styles.introActions}>
              <AiComingSoonLink href="/ask-ai" className={styles.aiButton}>Ask BlueMind AI</AiComingSoonLink>
            </div>
          </header>

          <div className={styles.sectionReveal}>
            <HomeScrollReveal>
              <div className={styles.sections}>
                {services.map((service, index) => (
                  <section
                    key={service.title}
                    className={styles.section}
                    data-home-reveal-group={`services-section-${index + 1}`}
                    data-home-reveal="left"
                    aria-labelledby={`service-${index + 1}`}
                  >
                    <div className={styles.number} aria-hidden="true">0{index + 1}</div>
                    <div className={styles.sectionCopy}>
                      <h2 id={`service-${index + 1}`}>{service.title}</h2>
                      <PointList points={[service.text]} />
                    </div>
                  </section>
                ))}
              </div>

              <section className={styles.cta} data-home-reveal-group="services-cta" data-home-reveal="left" aria-labelledby="services-cta-title">
                <h2 id="services-cta-title">Have an idea for your website?</h2>
                <PointList points={["Tell us what you have in mind. We’ll help turn it into a real website."]} />
              </section>
            </HomeScrollReveal>
          </div>
        </div>
      </div>
    </div>
  );
}
