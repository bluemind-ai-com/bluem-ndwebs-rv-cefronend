"use client";

import { useEffect, useState } from "react";
import buttonStyles from "../../components/home/hero.module.css";
import { useLocalization } from "../../components/localization-provider";
import pageStyles from "../../components/page-identity.module.css";
import { getStripeCheckoutStatus, getWebsitePackages, type StripeCheckoutStatus, type WebsitePackagePricingApi } from "../lib/api-client";
import { localizeQuotePackage, getQuoteCopy } from "./quote-copy";
import { packages, quoteNotes, type QuotePackage } from "./quote-data";
import PurchaseFlow from "./purchase-flow";
import styles from "./quote.module.css";
import CheckoutDialog from "../../components/checkout-dialog";

type FixedPackage = QuotePackage;
const buttonClass = `${buttonStyles.ctaButton} ${buttonStyles.primaryCta} ${styles.button}`;

function formatSekOre(amountOre: number) {
  const hasOre = amountOre % 100 !== 0;
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasOre ? 2 : 0,
    maximumFractionDigits: hasOre ? 2 : 0,
  }).format(amountOre / 100)} SEK`;
}

function formatOfferEnd(isoDate: string, locale: "en" | "sv" | "ar") {
  const end = new Date(isoDate);
  end.setMilliseconds(end.getMilliseconds() - 1);
  return new Intl.DateTimeFormat(locale === "sv" ? "sv-SE" : locale === "ar" ? "ar" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Stockholm",
  }).format(end);
}

export default function QuoteExperience() {
  const { locale } = useLocalization();
  const copy = getQuoteCopy(locale);
  const localizedPackages = packages.map(item => localizeQuotePackage(item, locale));
  const [interactive, setInteractive] = useState(false);
  const [pricingReady, setPricingReady] = useState(false);
  const [serverPricing, setServerPricing] = useState<Record<string, WebsitePackagePricingApi>>({});
  const [checkoutPackage, setCheckoutPackage] = useState<FixedPackage | null>(null);
  const [returnSessionId, setReturnSessionId] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState<StripeCheckoutStatus | null>(null);
  const [expandedPackages, setExpandedPackages] = useState<Record<string, boolean>>({});
  const isPackageExpanded = (packageId: string) => expandedPackages[packageId] === true;
  useEffect(() => {
    setInteractive(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getWebsitePackages().then(result => {
      if (cancelled || !result.success) return;
      const pricing = Object.fromEntries(result.packages.map(item => [item.packageId, item]));
      const allPackagesAvailable = packages.every(item => typeof pricing[item.checkoutId]?.totalAmountOre === "number");
      setServerPricing(pricing);
      setPricingReady(allPackagesAvailable);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session_id") || "";
    if (sessionId) {
      setReturnSessionId(sessionId);
      setCheckoutStatus(null);
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    if (params.get("checkout_cancelled")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!returnSessionId) return;
    let cancelled = false;
    let attempts = 0;
    let timeout = 0;
    async function pollStatus() {
      attempts += 1;
      const result = await getStripeCheckoutStatus(returnSessionId);
      if (cancelled) return;
      setCheckoutStatus(result);
      if (result.success && result.order) return;
      if (attempts < 12) timeout = window.setTimeout(pollStatus, 2500);
    }
    pollStatus();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [returnSessionId]);

  function isFixedPackage(item: QuotePackage): item is FixedPackage {
    return /SEK/i.test(item.price);
  }
  const packagesWithServerPricing = localizedPackages.map(item => {
    const server = serverPricing[item.checkoutId];
    if (!server || typeof server.totalAmountOre !== "number") return item;
    return {
      ...item,
      price: formatSekOre(server.totalAmountOre),
      offerActive: server.offerActive,
      offerEndsAt: server.offerEndsAt,
    };
  });
  const successfulCheckoutStatus = checkoutStatus?.success ? checkoutStatus : null;
  const returnedOrder = successfulCheckoutStatus?.order || null;
  const returnedOrderIsSandbox = Boolean(returnedOrder?.isSandboxTestOrder || returnedOrder?.testMode || returnedOrder?.paymentMode === "test" || returnedOrder?.stripeLivemode === false || successfulCheckoutStatus?.paymentMode === "test" || successfulCheckoutStatus?.stripeLivemode === false);

  return (
    <>
      <section className={`${styles.pricing} ${pageStyles.enter}`} aria-label={copy.pricingAria}>
        {packagesWithServerPricing.map(item => (
          <article key={item.id} className={`${styles.package} ${item.recommended ? styles.popular : ""}`} aria-labelledby={`package-${item.id}`}>
            <div className={styles.packageTop}>
              <span>{item.id}</span>
              <span className={styles.packageBadges}>
                {item.offerActive && <span className={styles.offerBadge}>{copy.launchOffer}</span>}
                {item.recommended && <span className={styles.badge}>{copy.recommended}</span>}
              </span>
            </div>
            <div className={styles.summary}>
              <h2 id={`package-${item.id}`}>{item.title}</h2>
              <p className={styles.price}>{item.price}</p>
              <p className={styles.priceNote}>{item.priceNote}</p>
              {item.offerActive && item.offerEndsAt && <p className={styles.offerEnds}>{copy.offerEnds}: {formatOfferEnd(item.offerEndsAt, locale)}</p>}
              <p className={styles.delivery}>{item.delivery}</p>
            </div>
            <p className={styles.description}>{item.description}</p>
            <ul className={styles.featureList}>
              {item.features.slice(0, item.visibleFeatures).map(feature => (
                <li key={feature}>
                  <span className={styles.featureDot} aria-hidden="true" />
                  <span>{feature}{item.assistant?.name === feature && <span className={styles.assistantDescription}>{item.assistant.description}</span>}</span>
                </li>
              ))}
            </ul>
            {item.detailSections.length > 0 && (
              <div className={styles.expandBlock}>
                <button type="button" className={styles.expandButton} aria-expanded={isPackageExpanded(item.checkoutId)} onClick={() => setExpandedPackages(current => ({ ...current, [item.checkoutId]: current[item.checkoutId] !== true }))}>
                  <span>{isPackageExpanded(item.checkoutId) ? copy.hideFeatures : copy.viewAllFeatures}</span>
                  <span aria-hidden="true">{isPackageExpanded(item.checkoutId) ? "\u2191" : "\u2193"}</span>
                </button>
              </div>
            )}
            {isPackageExpanded(item.checkoutId) && <div className={styles.detailSections}>
              {item.detailSections.map(section => <section key={section.title} className={styles.detailSection} aria-labelledby={`${item.checkoutId}-${section.title}`}>
                <h3 id={`${item.checkoutId}-${section.title}`}>{section.title}</h3>
                <ul>{section.items.map(detail => <li key={detail}><span className={styles.featureDot} aria-hidden="true" /><span>{detail}</span></li>)}</ul>
              </section>)}
            </div>}
            <button type="button" className={buttonClass} disabled={!interactive || !pricingReady} onClick={() => isFixedPackage(item) && setCheckoutPackage(item)}>{item.cta}</button>
          </article>
        ))}
      </section>
      <aside className={styles.sharedNotes} aria-label={copy.sharedNotesAria}>
        {quoteNotes.map(note => <section key={note.title} className={styles.sharedNote}>
          <h2>{copy.notes[note.title] ?? note.title}</h2>
          <p>{copy.notes[note.text] ?? note.text}</p>
        </section>)}
      </aside>
      <PurchaseFlow selectedPackage={checkoutPackage} onClose={() => setCheckoutPackage(null)} />
      {returnSessionId && (
        <CheckoutDialog labelledBy="stripe-return-title" onClose={() => setReturnSessionId("")}>
          <div className={styles.checkoutModal}>
            <button type="button" className={styles.checkoutClose} aria-label="Close checkout status" onClick={() => setReturnSessionId("")}>X</button>
            <div className={styles.checkoutStep}>
              {checkoutStatus?.success && checkoutStatus.order ? (
                <div className={styles.successState}>
                  <h2 id="stripe-return-title">{returnedOrderIsSandbox ? "Sandbox test payment confirmed" : "Payment confirmed"}</h2>
                  <p>{returnedOrderIsSandbox ? "Stripe confirmed this in test mode. This is not a real paid customer order and no live card was charged." : "Your order has been created after Stripe confirmed the live payment."}</p>
                  <div className={styles.orderNumber}><span>Your Order Number</span><strong>{checkoutStatus.order.orderNumber}</strong></div>
                  {checkoutStatus.amounts && <dl className={styles.paymentSummary}><div><dt>Total</dt><dd>{checkoutStatus.amounts.total}</dd></div><div><dt>Paid</dt><dd>{checkoutStatus.amounts.paid}</dd></div><div><dt>Remaining</dt><dd>{checkoutStatus.amounts.remaining}</dd></div></dl>}
                  <p className={styles.demoNotice}>{returnedOrderIsSandbox ? "TEST MODE: keep this separate from real customer revenue and live paid orders." : "Confirmation is generated by the backend after the verified Stripe webhook, not by the browser redirect."}</p>
                  <button type="button" className={buttonClass} onClick={() => setReturnSessionId("")}>Done</button>
                </div>
              ) : checkoutStatus?.success && checkoutStatus.status === "not_found" ? (
                <div className={styles.errorState}>
                  <span aria-hidden="true">!</span>
                  <h2 id="stripe-return-title">Checkout session not found.</h2>
                  <p>We could not find this Stripe Checkout session. Please contact BlueMind if money was charged.</p>
                  <button type="button" className={buttonClass} onClick={() => setReturnSessionId("")}>Close</button>
                </div>
              ) : checkoutStatus?.success && ["payment_failed", "expired", "amount_mismatch", "unpaid"].includes(checkoutStatus.status) ? (
                <div className={styles.errorState}>
                  <span aria-hidden="true">!</span>
                  <h2 id="stripe-return-title">{checkoutStatus.status === "expired" ? "Checkout expired" : "Payment not confirmed"}</h2>
                  <p>{checkoutStatus.status === "amount_mismatch" ? "Stripe reported an amount that did not match BlueMind pricing, so no order was confirmed." : checkoutStatus.status === "payment_failed" || checkoutStatus.status === "unpaid" ? "Stripe did not confirm a successful payment, so no order was created." : "This checkout session expired before payment was confirmed."}</p>
                  <button type="button" className={buttonClass} onClick={() => setReturnSessionId("")}>Close</button>
                </div>
              ) : checkoutStatus && !checkoutStatus.success ? (
                <div className={styles.errorState}>
                  <span aria-hidden="true">!</span>
                  <h2 id="stripe-return-title">We could not confirm the payment yet.</h2>
                  <p>{checkoutStatus.error}</p>
                  <button type="button" className={buttonClass} onClick={() => setReturnSessionId("")}>Close</button>
                </div>
              ) : (
                <div className={styles.processingState}>
                  <span className={styles.checkoutSpinner} aria-hidden="true" />
                  <h2 id="stripe-return-title">Preparing your order...</h2>
                  <p>Stripe is confirming the payment. Please keep this window open.</p>
                </div>
              )}
            </div>
          </div>
        </CheckoutDialog>
      )}
    </>
  );
}
