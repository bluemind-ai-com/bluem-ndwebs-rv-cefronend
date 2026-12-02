import Link from "next/link";
import { ArrowRight } from "lucide-react";
import HomeScrollReveal from "../../components/home/home-scroll-reveal";
import homeStyles from "../../components/home/home.module.css";
import pageStyles from "../../components/page-identity.module.css";
import { workflowHeadline, workSteps } from "../about/about-content";
import styles from "./how-we-work.module.css";

function PointList({ points }: { points: string[] }) {
  return <ul className={styles.pointList}>{points.map(point => <li key={point}>{point}</li>)}</ul>;
}

export default function HowWeWorkPage() {
  return (
    <div id="top" className={`workflow-page ${homeStyles.home} ${pageStyles.page}`}>
      <div className={pageStyles.body}>
        <div className={`${homeStyles.container} ${pageStyles.content} ${styles.content}`}>
          <header className={styles.intro} data-workflow-entry>
            <h1>How We Work</h1>
            <div className={styles.introCopy}>
              <p className={styles.headline}>{workflowHeadline}</p>
            </div>
          </header>

          <div className={styles.stepReveal}>
            <HomeScrollReveal>
              <ol className={styles.steps} aria-label="Our website project process">
                {workSteps.map((step, index) => (
                  <li key={step.title} className={styles.step} data-home-reveal-group={`how-step-${index + 1}`} data-home-reveal="left">
                    <div className={styles.stepNumber} aria-hidden="true">0{index + 1}</div>
                    <div className={styles.stepContent}>
                      <h2>{step.title}</h2>
                      <PointList points={step.points} />
                      {index === 0 && <Link className={styles.ideaLink} href="/ask-ai"><span>Share your idea</span><ArrowRight size={18} aria-hidden="true" /></Link>}
                    </div>
                  </li>
                ))}
              </ol>
            </HomeScrollReveal>
          </div>
        </div>
      </div>
    </div>
  );
}
