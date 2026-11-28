"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Billing } from "./care-data";
import styles from "./care.module.css";

type BillingToggleProps = {
  value: Billing;
  onChange: (billing: Billing) => void;
};

export default function BillingToggle({ value, onChange }: BillingToggleProps) {
  const root = useRef<HTMLFieldSetElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;

    const updateIndicator = () => {
      const input = element.querySelector<HTMLInputElement>(`input[value="${value}"]`);
      const option = input?.closest("label") as HTMLElement | null;
      if (!option) return;
      setIndicator({ left: option.offsetLeft, width: option.offsetWidth });
    };

    updateIndicator();
    const resizeObserver = new ResizeObserver(updateIndicator);
    resizeObserver.observe(element);
    element.querySelectorAll("label").forEach(option => resizeObserver.observe(option));
    const mutationObserver = new MutationObserver(updateIndicator);
    mutationObserver.observe(element, { subtree: true, childList: true, characterData: true });
    window.addEventListener("resize", updateIndicator);

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [value]);

  return (
    <fieldset ref={root} className={styles.billingToggle}>
      <legend className={styles.srOnly}>Pricing billing cycle</legend>
      <span
        className={styles.billingIndicator}
        aria-hidden="true"
        style={{
          width: indicator.width ? `${indicator.width}px` : undefined,
          transform: `translateX(${indicator.left}px)`,
        }}
      />
      {(["Monthly", "Yearly"] as const).map(cycle => (
        <label key={cycle} className={styles.billingOption}>
          <input type="radio" name="pricing-billing" value={cycle} checked={value === cycle} onChange={() => onChange(cycle)} />
          <span>{cycle}{cycle === "Yearly" && <small>2 months free</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}
