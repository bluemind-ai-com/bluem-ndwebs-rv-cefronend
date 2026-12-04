"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ComingSoonLink } from "../../components/ai-coming-soon";
import { carePlans, priceFor, type Billing, type PlanName } from "../care/care-data";
import { createStripeCheckout, sendEmailVerificationCode, verifyEmailVerificationCode } from "../lib/api-client";
import { useLocalization } from "../../components/localization-provider";
import { packages } from "./quote-data";
import styles from "./quote.module.css";
import CheckoutDialog from "../../components/checkout-dialog";
import BusinessOrderDetails, { emptyBusinessPreferences, type BusinessPreferences } from "./business-order-details";
import { businessOrderCopy, businessVerificationError } from "./business-order-copy";

type Package = (typeof packages)[number];
type FixedPackage = Package & { checkoutId: string; price: string };
type PaymentPlan = "full" | "deposit_50" | "deposit_25";
type PaymentMethod = "visa" | "mastercard" | "apple-pay" | "google-pay" | "paypal" | "klarna";
type Step = "review" | "details" | "email" | "choice" | "method" | "processing" | "success" | "care" | "final" | "error";

type ProjectDetails = {
  projectName: string;
  business: string;
  websiteType: string;
  pages: string;
  style: string;
  domain: string;
  logo: string;
  notes: string;
  selectedFeatures: string[];
};

type PurchaseCheckoutProps = {
  selectedPackage: FixedPackage | null;
  onClose: () => void;
  preview?: boolean;
};

const methodLabels: Record<PaymentMethod, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  "apple-pay": "Apple Pay",
  "google-pay": "Google Pay",
  paypal: "PayPal",
  klarna: "Klarna",
};

const klarnaCheckoutEnabled = process.env.NEXT_PUBLIC_ENABLE_STRIPE_KLARNA_CHECKOUT === "true";
const paypalCheckoutEnabled = process.env.NEXT_PUBLIC_ENABLE_STRIPE_PAYPAL_CHECKOUT === "true";

function resolveFrontendPaymentMethod(method: PaymentMethod): { supported: true; apiMethod: "visa" | "mastercard" | "card" | "klarna" | "paypal"; note: string } | { supported: false; note: string } {
  if (method === "visa") return { supported: true, apiMethod: "visa", note: "Stripe Checkout will open with card payment only. Use a Visa test card in Stripe Sandbox." };
  if (method === "mastercard") return { supported: true, apiMethod: "mastercard", note: "Stripe Checkout will open with card payment only. Use a Mastercard test card in Stripe Sandbox." };
  if (method === "klarna") {
    return klarnaCheckoutEnabled
      ? { supported: true, apiMethod: "klarna", note: "Stripe Checkout will open with Klarna only, if the Stripe Sandbox account and amount are eligible." }
      : { supported: false, note: "Klarna is not enabled for BlueMind Stripe Sandbox checkout yet. Please choose Visa or Mastercard." };
  }
  if (method === "paypal") {
    return paypalCheckoutEnabled
      ? { supported: true, apiMethod: "paypal", note: "Stripe Checkout will open with PayPal only, if PayPal is active in the Stripe Sandbox account." }
      : { supported: false, note: "PayPal is not integrated for BlueMind Stripe Sandbox checkout yet. Please choose Visa or Mastercard." };
  }
  return { supported: false, note: "Apple Pay and Google Pay are card wallets in Stripe hosted Checkout. They cannot be forced as the only hosted Checkout method here. Please choose Visa or Mastercard, or use a compatible wallet if Stripe shows it on your device." };
}

function PaymentBrand({ method }: { method: PaymentMethod }) {
  if (method === "paypal") return <span className={`${styles.paymentBrand} ${styles.paypalBrand}`} aria-hidden="true">PayPal</span>;
  const asset = method === "visa" ? "/images/footer/visa.png" : method === "mastercard" ? "/images/footer/mastercard.svg" : method === "apple-pay" ? "/images/footer/apple-pay.svg" : method === "google-pay" ? "/images/footer/google-pay.svg" : "/images/footer/klarna.svg";
  return <span className={`${styles.paymentBrand} ${method === "klarna" ? styles.klarnaBrand : ""}`} aria-hidden="true"><Image src={asset} width={method === "mastercard" ? 58 : 72} height={34} alt="" /></span>;
}

function detectCardBrand(value: string): "visa" | "mastercard" {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("5") || /^2[2-7]/.test(digits)) return "mastercard";
  return "visa";
}

const featureChips = ["Contact Form", "Booking", "Online Store", "Gallery", "Blog", "Payments", "Maps", "Social Media", "Newsletter", "Other"];

function parseSekOre(price: string) {
  const match = price.match(/([\d\s,]+)\s*SEK/i);
  if (!match) return null;
  return Number(match[1].replace(/[^\d]/g, "")) * 100;
}

function formatSekOre(amountOre: number) {
  const amount = amountOre / 100;
  const hasOre = amountOre % 100 !== 0;
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasOre ? 2 : 0,
    maximumFractionDigits: hasOre ? 2 : 0,
  }).format(amount)} SEK`;
}

function createCheckoutAttemptId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `attempt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function temporaryOrderNumber(packageId: string) {
  const seed = Array.from(packageId).reduce((total, char) => total + char.charCodeAt(0), 0);
  return `PREVIEW-${512 + (seed % 81)}`;
}

function Progress({ step, labels }: { step: Step; labels?: string[] }) {
  const active = step === "review" ? 0 : step === "details" || step === "email" ? 1 : step === "choice" || step === "method" || step === "processing" || step === "error" ? 2 : 3;
  return (
    <ol className={styles.checkoutProgress} aria-label="Checkout progress">
      {(labels || ["Package", "Details", "Payment", "Confirm"]).map((label, index) => <li key={label} data-active={index <= active} data-no-translate={labels ? true : undefined}>{label}</li>)}
    </ol>
  );
}

function Spinner() {
  return <span className={styles.checkoutSpinner} aria-hidden="true" />;
}

function SuccessMark() {
  return (
    <svg className={styles.successMark} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <circle cx="40" cy="40" r="34" />
      <path d="m24 42 11 11 22-26" />
    </svg>
  );
}

export default function PurchaseFlow({ selectedPackage, onClose, preview = false }: PurchaseCheckoutProps) {
  const { locale } = useLocalization();
  const [step, setStep] = useState<Step>("review");
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>("full");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("visa");
  const [cardNumber, setCardNumber] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [processingText, setProcessingText] = useState("Processing payment...");
  const [projectDetails, setProjectDetails] = useState<ProjectDetails>({ projectName: "", business: "", websiteType: "", pages: "", style: "", domain: "", logo: "", notes: "", selectedFeatures: [] });
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessPreferences, setBusinessPreferences] = useState<BusinessPreferences>(emptyBusinessPreferences);
  const isBusiness = selectedPackage?.checkoutId === "business-website";
  const businessStep = isBusiness && (step === "details" || step === "email");
  const businessCopy = businessOrderCopy[locale];
  const verificationBusy = useRef(false);
  const verificationVersion = useRef(0);
  const [emailSent, setEmailSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [checkoutAttemptId, setCheckoutAttemptId] = useState(createCheckoutAttemptId);
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [resendSeconds, setResendSeconds] = useState(59);
  const [careBilling, setCareBilling] = useState<Billing>("Monthly");
  const [carePlan, setCarePlan] = useState<PlanName | "">("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (previewTimer.current) clearTimeout(previewTimer.current); }, []);

  const totalOre = useMemo(() => parseSekOre(selectedPackage?.price ?? ""), [selectedPackage]);
  const demoOrderNumber = useMemo(() => selectedPackage ? temporaryOrderNumber(selectedPackage.checkoutId) : "#512", [selectedPackage]);
  const payNowOre = totalOre ? paymentPlan === "deposit_25" ? Math.floor(totalOre / 4) : paymentPlan === "deposit_50" ? Math.floor(totalOre / 2) : totalOre : 0;
  const remainingOre = totalOre ? totalOre - payNowOre : 0;
  const selectedCarePlan = carePlans.find(item => item.name === carePlan);
  const supportsDepositPayments = true;
  const selectedMethodState = resolveFrontendPaymentMethod(paymentMethod);

  useEffect(() => {
    verificationVersion.current += 1;
    if (!selectedPackage) return;
    setStep("review");
    setPaymentPlan("full");
    setPaymentMethod("visa");
    setCardNumber("");
    setCheckoutError("");
    setProcessingText("Processing payment...");
    setProjectDetails({ projectName: "", business: "", websiteType: "", pages: "", style: "", domain: "", logo: "", notes: "", selectedFeatures: [] });
    setCustomerEmail("");
    setCustomerName("");
    setPhone("");
    setBusinessPreferences(emptyBusinessPreferences);
    verificationBusy.current = false;
    submitting.current = false;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    setEmailSent(false);
    setEmailVerified(false);
    setCheckoutAttemptId(createCheckoutAttemptId());
    setEmailVerificationToken("");
    setSendingCode(false);
    setVerifyingCode(false);
    setCode("");
    setCodeError("");
    setResendSeconds(59);
    setCareBilling("Monthly");
    setCarePlan("");
    window.setTimeout(() => closeRef.current?.focus(), 0);
  }, [selectedPackage]);

  useEffect(() => {
    if (!emailSent || emailVerified || resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(current => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [emailSent, emailVerified, resendSeconds]);

  if (!selectedPackage || totalOre === null) return null;

  function toggleFeature(feature: string) {
    setProjectDetails(current => ({
      ...current,
      selectedFeatures: current.selectedFeatures.includes(feature) ? current.selectedFeatures.filter(item => item !== feature) : [...current.selectedFeatures, feature],
    }));
  }

  function updateDetail(field: keyof Omit<ProjectDetails, "selectedFeatures">, value: string) {
    setProjectDetails(current => ({ ...current, [field]: value }));
  }

  function submitProjectDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("email");
  }

  async function sendCode() {
    if (isBusiness && emailVerified) { setStep("email"); return; }
    if (preview) { setEmailSent(true); setResendSeconds(0); if (isBusiness) setStep("email"); return; }
    if (verificationBusy.current) return;
    const email = customerEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCodeError(isBusiness ? businessCopy.required : "Please enter a valid email address.");
      return;
    }
    if (emailSent && resendSeconds > 0) { if (isBusiness) setStep("email"); return; }
    verificationBusy.current = true;
    const version = verificationVersion.current;
    setSendingCode(true);
    setEmailVerified(false);
    setEmailVerificationToken("");
    setCode("");
    setCodeError("");
    const result = await sendEmailVerificationCode({ email, checkoutAttemptId, language: locale });
    if (version !== verificationVersion.current) return;
    verificationBusy.current = false;
    setSendingCode(false);
    if (!result.success) {
      setCodeError(isBusiness ? businessVerificationError(result.error, locale, true) : result.error);
      return;
    }
    setCustomerEmail(result.verification.email);
    setCheckoutAttemptId(result.verification.checkoutAttemptId);
    setEmailSent(true);
    setResendSeconds(result.verification.resendAfterSeconds || 59);
    if (isBusiness) setStep("email");
  }

  async function verifyCode() {
    if (verificationBusy.current || emailVerified) return;
    if (preview) { setEmailVerified(true); if (!isBusiness) setStep("choice"); return; }
    verificationBusy.current = true;
    const version = verificationVersion.current;
    setVerifyingCode(true);
    setCodeError("");
    const result = await verifyEmailVerificationCode({ email: customerEmail.trim().toLowerCase(), checkoutAttemptId, code });
    if (version !== verificationVersion.current) return;
    verificationBusy.current = false;
    setVerifyingCode(false);
    if (!result.success) {
      setCodeError(isBusiness ? businessVerificationError(result.error, locale) : result.error);
      return;
    }
    setCustomerEmail(result.verification.email);
    setCheckoutAttemptId(result.verification.checkoutAttemptId);
    setEmailVerificationToken(result.verification.verificationToken);
    setEmailVerified(true);
    if (!isBusiness) window.setTimeout(() => setStep("choice"), 650);
  }

  function simulatePayment(fail = false, nextStep: Step = "success") {
    if (!preview || submitting.current) return;
    submitting.current = true;
    setStep("processing");
    setProcessingText("Preview: simulating payment...");
    previewTimer.current = setTimeout(() => { submitting.current = false; setStep(fail ? "error" : nextStep); }, 900);
  }

  async function startStripeCheckout() {
    if (preview) { simulatePayment(); return; }
    if (submitting.current) return;
    if (!selectedPackage) return;
    if (!emailVerified || !emailVerificationToken) {
      setCodeError("Please verify your email before continuing to payment.");
      setStep("email");
      return;
    }
    setCheckoutError("");
    setProcessingText("Opening secure Stripe Checkout...");
    const methodState = resolveFrontendPaymentMethod(paymentMethod);
    if (!methodState.supported) {
      setCheckoutError(methodState.note);
      return;
    }
    submitting.current = true;
    setStep("processing");
    const result = await createStripeCheckout({
      packageId: selectedPackage.checkoutId,
      paymentOption: paymentPlan,
      paymentMethod: methodState.apiMethod,
      customerName: customerName.trim(),
      companyName: projectDetails.projectName,
      phone: phone.trim(),
      verifiedEmail: customerEmail,
      checkoutAttemptId,
      emailVerificationToken,
      projectDescription: isBusiness ? [`Package: ${selectedPackage.title}`, `Pages: ${[...businessPreferences.pages, ...businessPreferences.otherPages].join(", ") || "To be agreed"}`, businessPreferences.help ? "Help choosing pages requested" : "", `Style: ${businessPreferences.style}; Colors: ${businessPreferences.palette}`, businessPreferences.note].filter(Boolean).join("\n\n") : [
        projectDetails.notes,
        projectDetails.business ? `Business: ${projectDetails.business}` : "",
        projectDetails.websiteType ? `Website type: ${projectDetails.websiteType}` : "",
        projectDetails.pages ? `Pages: ${projectDetails.pages}` : "",
        projectDetails.style ? `Style: ${projectDetails.style}` : "",
      ].filter(Boolean).join("\n\n"),
      requestedFeatures: isBusiness ? selectedPackage.features : projectDetails.selectedFeatures,
      customerLanguage: locale,
      websiteDetails: {
        businessName: projectDetails.projectName,
        businessDescription: projectDetails.business,
        websiteType: isBusiness ? selectedPackage.checkoutId : projectDetails.websiteType,
        pagesNeeded: isBusiness ? [...businessPreferences.pages, ...businessPreferences.otherPages, ...(businessPreferences.help ? ["Help choosing pages requested"] : [])].join(", ") : projectDetails.pages,
        preferredStyle: isBusiness ? `Style: ${businessPreferences.style}; Colors: ${businessPreferences.palette}` : projectDetails.style,
        domainStatus: isBusiness ? [businessPreferences.domain, businessPreferences.domain === "yes" ? businessPreferences.domainUrl : ""].filter(Boolean).join(": ") : projectDetails.domain,
        logoStatus: isBusiness ? businessPreferences.logo : projectDetails.logo,
        additionalNotes: isBusiness ? businessPreferences.note : projectDetails.notes,
      },
    });

    if (!result.success) {
      submitting.current = false;
      setCheckoutError(result.error);
      setStep("error");
      return;
    }
    window.location.assign(result.checkout.checkoutUrl);
  }

  const paymentSummary = (
    <dl className={styles.paymentSummary}>
      <div><dt>Package</dt><dd>{selectedPackage.title}</dd></div>
      <div><dt>Total</dt><dd>{formatSekOre(totalOre)}</dd></div>
      <div><dt>Pay now</dt><dd>{formatSekOre(payNowOre)}</dd></div>
      <div><dt>{paymentPlan === "full" ? "Remaining" : "Remaining before delivery"}</dt><dd>{formatSekOre(remainingOre)}</dd></div>
    </dl>
  );

  return (
    <CheckoutDialog labelledBy="checkout-title" step={step} onClose={onClose}>
      <div className={styles.checkoutModal}>
        <button ref={closeRef} type="button" className={styles.checkoutClose} aria-label={businessStep ? businessCopy.close : "Close checkout"} onClick={onClose}>X</button>
        <Progress step={step} labels={businessStep ? businessCopy.progress : undefined} />
        {preview && <p className={styles.demoNotice} role="status">PREVIEW ONLY - no emails, orders, subscriptions or charges.</p>}
        <div className={styles.checkoutStep} data-step={step}>
          {(["details", "email", "choice", "method"] as Step[]).includes(step) && !businessStep && <button type="button" className={styles.checkoutGhost} onClick={() => setStep(({ details: "review", email: "details", choice: "email", method: "choice" } as Partial<Record<Step, Step>>)[step]!)}>Back</button>}
          {step === "review" && (
            <>
              <p className={styles.checkoutEyebrow}>Review package</p>
              <h2 id="checkout-title">{selectedPackage.title}</h2>
              <p className={styles.checkoutLead}>{selectedPackage.description}</p>
              <div className={styles.reviewCard}>
                <div><span>Price</span><strong>{formatSekOre(totalOre)}</strong></div>
                <div><span>Delivery</span><strong>{selectedPackage.delivery}</strong></div>
                <div><span>Responsive</span><strong>Desktop / Tablet / Mobile</strong></div>
              </div>
              <ul className={styles.checkoutFeatures}>{selectedPackage.features.map(feature => <li key={feature}>{feature}{selectedPackage.assistant?.name === feature && <span className={styles.assistantDescription}>{selectedPackage.assistant.description}</span>}</li>)}</ul>
              <button type="button" className={styles.checkoutPrimary} onClick={() => setStep("details")}>Continue</button>
            </>
          )}

          {businessStep && <BusinessOrderDetails
            locale={locale} packageName={selectedPackage.title} phase={step as "details" | "email"}
            name={customerName} business={projectDetails.projectName} email={customerEmail} phone={phone}
            onIdentity={(field, value) => {
              setCodeError("");
              if (field === "name") setCustomerName(value);
              if (field === "business") updateDetail("projectName", value);
              if (field === "phone") setPhone(value);
              if (field === "email") { setCustomerEmail(value); setEmailSent(false); setEmailVerified(false); setEmailVerificationToken(""); setCode(""); }
            }}
            value={businessPreferences} onChange={setBusinessPreferences} error={codeError}
            sending={sendingCode} verifying={verifyingCode} verified={emailVerified} code={code} cooldown={resendSeconds} preview={preview}
            onCode={value => { setCode(value); setCodeError(""); }} onSend={sendCode} onVerify={verifyCode}
            onPrevious={() => { setCodeError(""); setStep("review"); }}
            onEditEmail={() => { setCodeError(""); setStep("details"); }} onPayment={() => setStep("choice")}
          />}
          {step === "details" && !isBusiness && (
            <form className={styles.projectDetails} onSubmit={submitProjectDetails}>
              <p className={styles.checkoutEyebrow}>Project details</p>
              <h2 id="checkout-title">Tell us about your project</h2>
              <p className={styles.checkoutLead}>Share the essentials now. We will refine everything with you after your order is created.</p>
              <div className={styles.detailsFields}>
                <label>Your name<input autoComplete="name" required value={customerName} onChange={event => setCustomerName(event.target.value)} /></label>
                <label>Phone (optional)<input type="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label>
                <label>Project / Business Name<input value={projectDetails.projectName} onChange={event => updateDetail("projectName", event.target.value)} /></label>
                <label>What does your business do?<textarea rows={3} value={projectDetails.business} onChange={event => updateDetail("business", event.target.value)} /></label>
                <div className={styles.detailGrid}>
                  <label>What type of website do you want?<input value={projectDetails.websiteType} onChange={event => updateDetail("websiteType", event.target.value)} /></label>
                  <label>Pages you need<input placeholder="Home, About, Services..." value={projectDetails.pages} onChange={event => updateDetail("pages", event.target.value)} /></label>
                </div>
                <fieldset className={styles.featureChips}>
                  <legend>Features you need</legend>
                  {featureChips.map(feature => <button key={feature} type="button" data-selected={projectDetails.selectedFeatures.includes(feature)} onClick={() => toggleFeature(feature)}>{feature}</button>)}
                </fieldset>
                <div className={styles.detailGrid}>
                  <label>Preferred style / colors<input value={projectDetails.style} onChange={event => updateDetail("style", event.target.value)} /></label>
                  <label>Do you already have a domain?<select value={projectDetails.domain} onChange={event => updateDetail("domain", event.target.value)}><option value="">Select</option><option>Yes</option><option>No</option><option>Not sure</option></select></label>
                  <label>Do you already have a logo?<select value={projectDetails.logo} onChange={event => updateDetail("logo", event.target.value)}><option value="">Select</option><option>Yes</option><option>No</option><option>Need help</option></select></label>
                </div>
                <label>Tell us about your project<textarea required rows={6} value={projectDetails.notes} onChange={event => updateDetail("notes", event.target.value)} /></label>
              </div>
              <button type="submit" className={styles.checkoutPrimary}>Continue to Email Verification</button>
            </form>
          )}

          {step === "email" && !isBusiness && (
            <>
              <p className={styles.checkoutEyebrow}>Email verification</p>
              <h2 id="checkout-title">Verify your order email</h2>
              <p className={styles.checkoutLead}>This verified email will be linked to your order, payment confirmation, project summary, and future BlueMind Care validation.</p>
              <div className={styles.emailVerify}>
                {codeError && !emailSent && <p role="alert" className={styles.verifyError}>{codeError}</p>}
                <label>Email Address<input type="email" value={customerEmail} onChange={event => { setCustomerEmail(event.target.value); setCodeError(""); setEmailSent(false); setEmailVerified(false); setEmailVerificationToken(""); setCode(""); setResendSeconds(0); }} required /></label>
                <button type="button" className={styles.checkoutPrimary} onClick={sendCode} disabled={sendingCode || (emailSent && resendSeconds > 0)}>{sendingCode ? "Sending..." : emailSent ? "Send verification code again" : "Send verification code"}</button>
                {emailSent && (
                  <div className={styles.verifyPanel}>
                    <label>Enter the 6-digit code we sent to your email.<input inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" /></label>
                    <div className={styles.verifyActions}>
                      <button type="button" className={styles.checkoutPrimary} onClick={verifyCode} disabled={verifyingCode || code.length !== 6}>{verifyingCode ? "Verifying..." : "Verify Email"}</button>
                      {resendSeconds > 0 ? <span>Resend code in {resendSeconds}s</span> : <button type="button" className={styles.checkoutGhost} onClick={sendCode} disabled={sendingCode}>{sendingCode ? "Sending..." : "Resend Code"}</button>}
                    </div>
                    {codeError && <p className={styles.verifyError}>{codeError}</p>}
                    {emailVerified && <p className={styles.verifySuccess}><SuccessMark /> Email verified</p>}
                  </div>
                )}
              </div>
            </>
          )}

          {step === "choice" && (
            <>
              <p className={styles.checkoutEyebrow}>Payment choice</p>
              <h2 id="checkout-title">How would you like to pay?</h2>
              <div className={styles.planGrid}>
                <button type="button" data-selected={paymentPlan === "full"} onClick={() => setPaymentPlan("full")}><span>Pay in Full</span><strong>{formatSekOre(totalOre)}</strong><small>No remaining balance.</small></button>
                {supportsDepositPayments && <button type="button" data-selected={paymentPlan === "deposit_50"} onClick={() => setPaymentPlan("deposit_50")}><span>Pay 50% Now</span><strong>{formatSekOre(Math.floor(totalOre / 2))}</strong><small>Pay the remaining {formatSekOre(totalOre - Math.floor(totalOre / 2))} according to the agreed delivery terms.</small></button>}
                {supportsDepositPayments && <button type="button" data-selected={paymentPlan === "deposit_25"} onClick={() => setPaymentPlan("deposit_25")}><span>Pay 25% Now</span><strong>{formatSekOre(Math.floor(totalOre / 4))}</strong><small>Pay the remaining {formatSekOre(totalOre - Math.floor(totalOre / 4))} according to the agreed delivery terms.</small></button>}
              </div>
              {paymentSummary}
              <button type="button" className={styles.checkoutPrimary} onClick={() => setStep("method")}>Continue to Payment</button>
            </>
          )}

          {step === "method" && (
            <>
              <p className={styles.checkoutEyebrow}>{preview ? "Payment preview" : "Secure Stripe Checkout"}</p>
              <h2 id="checkout-title">Choose payment method</h2>
              <p className={styles.demoNotice}>{preview ? "This demonstration never opens Stripe or takes payment." : "You will continue to secure Stripe Checkout. Enter payment details there, never in this form."}</p>
              <div className={styles.methodGrid}>{(Object.keys(methodLabels) as PaymentMethod[]).map(method => {
                const methodState = resolveFrontendPaymentMethod(method);
                return <button key={method} type="button" data-method={method} data-selected={paymentMethod === method} data-unavailable={!methodState.supported || undefined} onClick={() => { setPaymentMethod(method); setCheckoutError(""); }}><PaymentBrand method={method} /><span>{methodLabels[method]}</span>{!methodState.supported && <small>Unavailable</small>}</button>;
              })}</div>
              <div className={styles.walletDemo}>{preview ? "Demonstration only. Do not enter real payment details." : selectedMethodState.supported ? "Payment is completed on Stripe. Available methods depend on your device and account eligibility." : "This payment method is not currently available. Please choose a supported method."}</div>
              {checkoutError && <p className={styles.verifyError}>{checkoutError}</p>}
              {paymentSummary}
              <div className={styles.checkoutActions}>
                {preview && <button type="button" className={styles.checkoutGhost} onClick={() => simulatePayment(true)}>Preview failure</button>}
                <button type="button" className={styles.checkoutPrimary} disabled={!selectedMethodState.supported} onClick={startStripeCheckout}>{paymentPlan === "full" ? `Pay ${formatSekOre(payNowOre)}` : `Pay ${formatSekOre(payNowOre)} now`}</button>
              </div>
            </>
          )}

          {step === "processing" && <div className={styles.processingState}><Spinner /><h2 id="checkout-title">{processingText}</h2><p>Please keep this window open.</p></div>}

          {step === "success" && (
            <div className={styles.successState}>
              <SuccessMark />
              <h2 id="checkout-title">Demo checkout preview complete</h2>
              <p>No real payment was processed and no real order was created.</p>
              <div className={styles.orderNumber}><span>Preview reference</span><strong className={styles.previewReference}>{demoOrderNumber}</strong></div>
              <p className={styles.demoNotice}>This is not a real order number.</p>
              <div className={styles.emailPreview}><span>Demo email preview for:</span><strong>{customerEmail}</strong><small>The backend will send a real confirmation only after Stripe confirms an actual payment through a verified webhook.</small></div>
              <section className={styles.careUpsell} aria-labelledby="care-upsell-title">
                <h3 id="care-upsell-title">Keep your website running smoothly with BlueMind Care.</h3>
                <div>{carePlans.map(plan => <button key={plan.id} type="button" onClick={() => { setCarePlan(plan.name); setStep("care"); }}><span>{plan.name}</span><strong>{priceFor(plan, "Monthly")} / month</strong></button>)}</div>
                <ComingSoonLink href="/care" kind="subscriptions" className={styles.checkoutGhost}>Learn More</ComingSoonLink>
              </section>
              <button type="button" className={styles.checkoutPrimary} onClick={() => setStep("final")}>Continue</button>
            </div>
          )}

          {step === "care" && selectedCarePlan && (
            <div>
              <p className={styles.checkoutEyebrow}>BlueMind Care</p>
              <h2 id="checkout-title">Activate {selectedCarePlan.name}</h2>
              <p className={styles.checkoutLead}>Connected to order {demoOrderNumber} and {customerEmail}.</p>
              <fieldset className={styles.billingMini}><legend>Billing</legend>{(["Monthly", "Yearly"] as const).map(cycle => <button key={cycle} type="button" data-selected={careBilling === cycle} onClick={() => setCareBilling(cycle)}>{cycle}<span>{priceFor(selectedCarePlan, cycle)}</span></button>)}</fieldset>
              <div className={styles.walletDemo}>{selectedCarePlan.name} · {careBilling} · {priceFor(selectedCarePlan, careBilling)}</div>
              <div className={styles.checkoutActions}><button type="button" className={styles.checkoutPrimary} onClick={() => simulatePayment(false, "final")}>Activate BlueMind Care</button><button type="button" className={styles.checkoutGhost} onClick={() => setStep("final")}>Skip Care for now</button></div>
            </div>
          )}

          {step === "final" && (
            <div className={styles.successState}>
              <SuccessMark />
              <h2 id="checkout-title">Thank you.</h2>
              <p>Preview complete. No order was submitted.</p>
              <div className={styles.orderNumber}><span>Preview reference</span><strong className={styles.previewReference}>{demoOrderNumber}</strong></div>
              <p>No payment was taken and no subscription was activated.</p>
              {carePlan && selectedCarePlan ? <p className={styles.demoNotice}>BlueMind Care selected: {selectedCarePlan.name} · {careBilling}.</p> : null}
              <p className={styles.demoNotice}>Preview payment selection: {formatSekOre(payNowOre)}. No funds were charged.</p>
              <button type="button" className={styles.checkoutPrimary} onClick={onClose}>Done</button>
            </div>
          )}

          {step === "error" && <div className={styles.errorState}><span aria-hidden="true">!</span><h2 id="checkout-title">Payment couldn&apos;t be completed.</h2><p>{checkoutError || "Please check your payment details and try again."}</p><button type="button" className={styles.checkoutPrimary} onClick={() => setStep("method")}>Try Again</button></div>}
        </div>
      </div>
    </CheckoutDialog>
  );
}
