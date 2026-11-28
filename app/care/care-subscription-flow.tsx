"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StarMark } from "../../components/star-mark";
import { useLocalization, type Locale } from "../../components/localization-provider";
import buttonStyles from "../../components/home/hero.module.css";
import pageStyles from "../../components/page-identity.module.css";
import {
  cancelCareSubscription,
  createCareStripeCheckout,
  getCarePlans,
  getCareCheckoutStatus,
  loadCareSubscriptions,
  sendEmailVerificationCode,
  verifyEmailVerificationCode,
  type CarePlanApi,
  type CareSubscription,
} from "../lib/api-client";
import { carePlans, priceFor, type Billing, type PlanName } from "./care-data";
import CareFaq from "./care-faq";
import BillingToggle from "./billing-toggle";
import styles from "./care.module.css";

type CareStep = "verify" | "code" | "review" | "processing" | "success" | "error";
type ManageStep = "email" | "code" | "list";
type ModalKind = "subscribe" | "manage" | null;
type CancellationReason = "" | "too_expensive" | "no_longer_needed" | "technical_issue" | "not_satisfied" | "other";
type BusyAction = "send-care-code" | "verify-care-code" | "checkout" | "send-manage-code" | "verify-manage-code" | "cancel" | null;
type DisplayCarePlan = {
  id: string;
  name: PlanName;
  monthly: number;
  yearly: number;
  recommended: boolean;
  description: string;
  features: string[];
};

const buttonClass = `${buttonStyles.ctaButton} ${styles.button}`;
const careCopy: Record<Locale, Record<string, string>> = {
  en: {
    close: "Close",
    subscription: "Subscription",
    subscribeTitle: "Subscribe to BlueMind Care",
    subscribeIntro: "Enter the order number and verified order email for the website you want covered.",
    orderNumber: "Order Number",
    orderEmail: "Order Email",
    orderNote: "BlueMind Care is available for websites connected to a BlueMind order.",
    sendCode: "Send Verification Code",
    resendCode: "Resend code in",
    verifyOrderEmail: "Verify order email",
    codeSentTo: "Enter the six-digit code sent to",
    verificationCode: "Verification code",
    verifyEmail: "Verify Email",
    reviewPlan: "Review Care Plan",
    plan: "Plan",
    billing: "Billing",
    price: "Price",
    billingTerms: "Billing terms",
    order: "Order",
    email: "Email",
    continueCheckout: "Continue to Stripe Checkout",
    openingCheckout: "Opening Stripe Checkout...",
    keepWindowOpen: "Please keep this window open.",
    subscriptionError: "We could not start the subscription.",
    tryAgain: "Try Again",
    manageLink: "Manage or cancel your subscription",
    manageTitle: "Manage Your Subscription",
    manageIntro: "Verify your email to view and manage BlueMind Care subscriptions connected to that address.",
    verifyOwnership: "Verify email ownership",
    loadSubscriptions: "Load Subscriptions",
    subscriptionsLoaded: "Subscriptions loaded.",
    noSubscriptions: "No BlueMind Care subscriptions were found for this verified email.",
    nextRenewal: "Next renewal",
    renewalDisabled: "Renewal disabled",
    paidThrough: "Paid through",
    cancelSubscription: "Cancel subscription",
    cancelFutureRenewal: "Cancel future renewal",
    activeUntilPeriodEnds: "Active until paid period ends",
    cancelWhy: "Why would you like to cancel?",
    reasonOptional: "Select a reason (optional)",
    tooExpensive: "The price is too high.",
    noLongerNeeded: "I no longer need website care.",
    technicalIssue: "I had a technical issue.",
    notSatisfied: "The service did not meet my expectations.",
    other: "Other.",
    tellUsMore: "Tell us more (optional)",
    contactSupport: "Contact support",
    keepSubscription: "Keep subscription",
    confirmCancellation: "Confirm cancellation",
    cancelConfirmNote: "Your service remains active until the paid period ends. Confirming stops automatic renewal according to the current subscription terms.",
    futureRenewalCancelled: "Future renewal cancelled. Service remains active until",
    updatingRenewal: "Updating subscription renewal...",
    confirmingSubscription: "Confirming your subscription...",
    stripeResult: "Stripe is sending the verified subscription result to BlueMind.",
    activated: "BlueMind Care activated",
    confirmedByStripe: "Your subscription was confirmed by Stripe and saved by BlueMind.",
    noSubscriptionCreated: "Care checkout was cancelled. No subscription was created.",
  },
  sv: {
    close: "Stäng",
    subscription: "Prenumeration",
    subscribeTitle: "Prenumerera på BlueMind Care",
    subscribeIntro: "Ange ordernumret och den verifierade order-e-postadressen för webbplatsen du vill täcka.",
    orderNumber: "Ordernummer",
    orderEmail: "Order-e-post",
    orderNote: "BlueMind Care är tillgängligt för webbplatser som är kopplade till en BlueMind-order.",
    sendCode: "Skicka verifieringskod",
    resendCode: "Skicka koden igen om",
    verifyOrderEmail: "Verifiera order-e-post",
    codeSentTo: "Ange den sexsiffriga koden som skickades till",
    verificationCode: "Verifieringskod",
    verifyEmail: "Verifiera e-post",
    reviewPlan: "Granska Care-plan",
    plan: "Plan",
    billing: "Fakturering",
    price: "Pris",
    billingTerms: "Fakturavillkor",
    order: "Order",
    email: "E-post",
    continueCheckout: "Fortsätt till Stripe Checkout",
    openingCheckout: "Öppnar Stripe Checkout...",
    keepWindowOpen: "Låt det här fönstret vara öppet.",
    subscriptionError: "Vi kunde inte starta prenumerationen.",
    tryAgain: "Försök igen",
    manageLink: "Hantera eller säg upp din prenumeration",
    manageTitle: "Hantera din prenumeration",
    manageIntro: "Verifiera din e-post för att se och hantera BlueMind Care-prenumerationer kopplade till adressen.",
    verifyOwnership: "Verifiera ägarskap av e-post",
    loadSubscriptions: "Ladda prenumerationer",
    subscriptionsLoaded: "Prenumerationerna har laddats.",
    noSubscriptions: "Inga BlueMind Care-prenumerationer hittades för den verifierade e-postadressen.",
    nextRenewal: "Nästa förnyelse",
    renewalDisabled: "Förnyelse avstängd",
    paidThrough: "Betald till",
    cancelSubscription: "Säg upp prenumerationen",
    cancelFutureRenewal: "Avsluta framtida förnyelse",
    activeUntilPeriodEnds: "Aktiv tills den betalda perioden slutar",
    cancelWhy: "Varför vill du avsluta?",
    reasonOptional: "Välj en anledning (valfritt)",
    tooExpensive: "Priset är för högt.",
    noLongerNeeded: "Jag behöver inte webbplatsvård längre.",
    technicalIssue: "Jag hade ett tekniskt problem.",
    notSatisfied: "Tjänsten motsvarade inte mina förväntningar.",
    other: "Annat.",
    tellUsMore: "Berätta mer (valfritt)",
    contactSupport: "Kontakta support",
    keepSubscription: "Behåll prenumerationen",
    confirmCancellation: "Bekräfta uppsägning",
    cancelConfirmNote: "Tjänsten är aktiv tills den betalda perioden slutar. En bekräftelse stoppar automatisk förnyelse enligt de aktuella prenumerationsvillkoren.",
    futureRenewalCancelled: "Framtida förnyelse har avslutats. Tjänsten är aktiv till",
    updatingRenewal: "Uppdaterar prenumerationens förnyelse...",
    confirmingSubscription: "Bekräftar din prenumeration...",
    stripeResult: "Stripe skickar det verifierade prenumerationsresultatet till BlueMind.",
    activated: "BlueMind Care aktiverad",
    confirmedByStripe: "Din prenumeration bekräftades av Stripe och sparades av BlueMind.",
    noSubscriptionCreated: "Care-betalningen avbröts. Ingen prenumeration skapades.",
  },
  ar: {
    close: "إغلاق",
    subscription: "الاشتراك",
    subscribeTitle: "الاشتراك في BlueMind Care",
    subscribeIntro: "أدخل رقم الطلب والبريد الإلكتروني الموثق للطلب الخاص بالموقع الذي تريد تغطيته.",
    orderNumber: "رقم الطلب",
    orderEmail: "البريد الإلكتروني للطلب",
    orderNote: "تتوفر BlueMind Care للمواقع المرتبطة بطلب BlueMind.",
    sendCode: "إرسال رمز التحقق",
    resendCode: "إعادة إرسال الرمز خلال",
    verifyOrderEmail: "التحقق من بريد الطلب",
    codeSentTo: "أدخل الرمز المؤلف من ستة أرقام الذي أُرسل إلى",
    verificationCode: "رمز التحقق",
    verifyEmail: "تحقق من البريد الإلكتروني",
    reviewPlan: "مراجعة خطة Care",
    plan: "الباقة",
    billing: "الفوترة",
    price: "السعر",
    billingTerms: "شروط الفوترة",
    order: "الطلب",
    email: "البريد الإلكتروني",
    continueCheckout: "المتابعة إلى Stripe Checkout",
    openingCheckout: "جارٍ فتح Stripe Checkout...",
    keepWindowOpen: "أبقِ هذه النافذة مفتوحة.",
    subscriptionError: "تعذر بدء الاشتراك.",
    tryAgain: "حاول مرة أخرى",
    manageLink: "إدارة الاشتراك أو إلغاؤه",
    manageTitle: "إدارة الاشتراك",
    manageIntro: "تحقق من بريدك الإلكتروني لعرض اشتراكات BlueMind Care المرتبطة بهذا العنوان وإدارتها.",
    verifyOwnership: "التحقق من ملكية البريد الإلكتروني",
    loadSubscriptions: "تحميل الاشتراكات",
    subscriptionsLoaded: "تم تحميل الاشتراكات.",
    noSubscriptions: "لم يتم العثور على اشتراكات BlueMind Care لهذا البريد الموثق.",
    nextRenewal: "التجديد القادم",
    renewalDisabled: "التجديد متوقف",
    paidThrough: "الخدمة مدفوعة حتى",
    cancelSubscription: "إلغاء الاشتراك",
    cancelFutureRenewal: "إلغاء التجديد القادم",
    activeUntilPeriodEnds: "نشط حتى انتهاء الفترة المدفوعة",
    cancelWhy: "لماذا ترغب في الإلغاء؟",
    reasonOptional: "اختر سبباً (اختياري)",
    tooExpensive: "السعر مرتفع جداً.",
    noLongerNeeded: "لم أعد بحاجة إلى رعاية الموقع.",
    technicalIssue: "واجهت مشكلة تقنية.",
    notSatisfied: "الخدمة لم تلبِّ توقعاتي.",
    other: "سبب آخر.",
    tellUsMore: "أخبرنا بالمزيد (اختياري)",
    contactSupport: "تواصل مع الدعم",
    keepSubscription: "الاحتفاظ بالاشتراك",
    confirmCancellation: "تأكيد الإلغاء",
    cancelConfirmNote: "تبقى الخدمة نشطة حتى انتهاء الفترة المدفوعة. يؤدي التأكيد إلى إيقاف التجديد التلقائي وفق شروط الاشتراك الحالية.",
    futureRenewalCancelled: "تم إلغاء التجديد القادم. تبقى الخدمة نشطة حتى",
    updatingRenewal: "جارٍ تحديث تجديد الاشتراك...",
    confirmingSubscription: "جارٍ تأكيد اشتراكك...",
    stripeResult: "يرسل Stripe نتيجة الاشتراك الموثقة إلى BlueMind.",
    activated: "تم تفعيل BlueMind Care",
    confirmedByStripe: "أكد Stripe اشتراكك وتم حفظه في BlueMind.",
    noSubscriptionCreated: "تم إلغاء عملية Care. لم يتم إنشاء اشتراك.",
  },
};

function careText(locale: Locale, key: string) {
  return careCopy[locale][key] ?? careCopy.en[key] ?? key;
}

const reasonLabels: Record<Locale, Record<Exclude<CancellationReason, "">, string>> = {
  en: { too_expensive: careCopy.en.tooExpensive, no_longer_needed: careCopy.en.noLongerNeeded, technical_issue: careCopy.en.technicalIssue, not_satisfied: careCopy.en.notSatisfied, other: careCopy.en.other },
  sv: { too_expensive: careCopy.sv.tooExpensive, no_longer_needed: careCopy.sv.noLongerNeeded, technical_issue: careCopy.sv.technicalIssue, not_satisfied: careCopy.sv.notSatisfied, other: careCopy.sv.other },
  ar: { too_expensive: careCopy.ar.tooExpensive, no_longer_needed: careCopy.ar.noLongerNeeded, technical_issue: careCopy.ar.technicalIssue, not_satisfied: careCopy.ar.notSatisfied, other: careCopy.ar.other },
};

function Spinner() {
  return <span className={styles.careSpinner} aria-hidden="true" />;
}

function SuccessMark() {
  return (
    <svg className={styles.careSuccessMark} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <circle cx="40" cy="40" r="34" />
      <path d="m24 42 11 11 22-26" />
    </svg>
  );
}

function createAttemptId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `care-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function planIdForName(name: PlanName) {
  return name === "BlueMind Essential" ? "care-basic" : name === "BlueMind Pro" ? "care-pro" : "care-plus";
}

function billingToApi(value: Billing): "monthly" | "yearly" {
  return value === "Yearly" ? "yearly" : "monthly";
}

function displayPlanFromServer(serverPlan: CarePlanApi): DisplayCarePlan | null {
  const localPlan = carePlans.find(item => planIdForName(item.name) === serverPlan.planId);
  if (!localPlan || serverPlan.name !== localPlan.name || serverPlan.currency !== "SEK") return null;
  if (!Number.isInteger(serverPlan.monthlyAmountOre) || !Number.isInteger(serverPlan.yearlyAmountOre)) return null;
  if (serverPlan.monthlyAmountOre <= 0 || serverPlan.yearlyAmountOre !== serverPlan.monthlyAmountOre * 10) return null;
  if (!Array.isArray(serverPlan.features) || serverPlan.features.some(feature => typeof feature !== "string")) return null;
  return {
    ...localPlan,
    monthly: serverPlan.monthlyAmountOre / 100,
    yearly: serverPlan.yearlyAmountOre / 100,
    features: serverPlan.features,
  };
}

function formatDate(value: string | null | undefined, locale: Locale = "en") {
  if (!value) return locale === "ar" ? "غير متاح" : locale === "sv" ? "Inte tillgängligt" : "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : locale === "sv" ? "sv-SE" : "en", { month: "long", day: "numeric", year: "numeric" }).format(date);
}

function formatOre(value: number) {
  return `${new Intl.NumberFormat("sv-SE").format(value / 100)} SEK`;
}

function subscriptionStatusText(subscription: CareSubscription, locale: Locale) {
  if (subscription.cancelAtPeriodEnd) return careText(locale, "activeUntilPeriodEnds");
  return subscription.status.replace(/_/g, " ");
}

function priceMeta(billing: Billing, locale: Locale) {
  if (locale === "ar") return `SEK / ${billing === "Monthly" ? "شهر" : "سنة"} · شامل ضريبة القيمة المضافة`;
  if (locale === "sv") return `SEK / ${billing === "Monthly" ? "månad" : "år"} · Moms ingår`;
  return `SEK / ${billing === "Monthly" ? "month" : "year"} · VAT included`;
}

function annualBillingNote(locale: Locale) {
  if (locale === "ar") return "تُدفع الفوترة السنوية مقدماً. احصل على 12 شهراً بسعر 10 أشهر.";
  if (locale === "sv") return "Årsbetalning görs i förskott. Få 12 månader till priset av 10.";
  return "Billed yearly upfront. Get 12 months for the price of 10.";
}

function monthlyBillingNote(locale: Locale) {
  if (locale === "ar") return "تُجدّد الفوترة شهرياً حتى يتم إلغاؤها.";
  if (locale === "sv") return "Faktureras månadsvis och förnyas varje månad tills den sägs upp.";
  return "Billed monthly and renews monthly until cancelled.";
}

function careOptionalNote(locale: Locale) {
  if (locale === "ar") return "رعاية الموقع اختيارية.";
  if (locale === "sv") return "Webbplatsvård är valfri.";
  return "Website care is optional.";
}

function hostingNote(locale: Locale) {
  if (locale === "ar") return "لا تشمل الخدمة الاستضافة والنطاقات وخدمات الجهات الخارجية المدفوعة.";
  if (locale === "sv") return "Hosting, domäner och betalda tredjepartstjänster ingår inte.";
  return "Hosting, domains and paid third-party services are not included.";
}

function choosePlanLabel(plan: DisplayCarePlan, locale: Locale) {
  const shortName = plan.name.replace("BlueMind ", "");
  if (locale === "ar") return `اختر ${shortName}`;
  if (locale === "sv") return `Välj ${shortName}`;
  return `Choose ${shortName}`;
}

export default function CareSubscriptionFlow() {
  const { locale, translate } = useLocalization();
  const [plans, setPlans] = useState<DisplayCarePlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState("");
  const [billing, setBilling] = useState<Billing>("Monthly");
  const [plan, setPlan] = useState<PlanName>("BlueMind Plus");
  const [orderNumber, setOrderNumber] = useState("");
  const [orderEmail, setOrderEmail] = useState("");
  const [attemptId, setAttemptId] = useState(createAttemptId);
  const [verificationToken, setVerificationToken] = useState("");
  const [code, setCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<CareStep>("verify");
  const [interactive, setInteractive] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [returnSessionId, setReturnSessionId] = useState("");
  const [returnStatus, setReturnStatus] = useState<CareSubscription | null>(null);
  const [manageEmail, setManageEmail] = useState("");
  const [manageAttemptId, setManageAttemptId] = useState(createAttemptId);
  const [manageToken, setManageToken] = useState("");
  const [manageCode, setManageCode] = useState("");
  const [manageStep, setManageStep] = useState<ManageStep>("email");
  const [subscriptions, setSubscriptions] = useState<CareSubscription[]>([]);
  const [cancelTarget, setCancelTarget] = useState<CareSubscription | null>(null);
  const [cancelReason, setCancelReason] = useState<CancellationReason>("");
  const [cancelReasonText, setCancelReasonText] = useState("");
  const [modal, setModal] = useState<ModalKind>(null);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const modalRef = useRef<HTMLElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const busyActionRef = useRef<BusyAction>(null);
  busyActionRef.current = busyAction;

  useEffect(() => setInteractive(true), []);

  useEffect(() => {
    if (!modal) return;
    const previousActive = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      const first = modalRef.current?.querySelector<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']");
      first?.focus();
    }, 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busyActionRef.current) {
        event.preventDefault();
        setModal(null);
        return;
      }
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex='0']"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (lastTriggerRef.current?.isConnected) lastTriggerRef.current.focus();
      else previousActive?.focus();
    };
  }, [modal]);

  useEffect(() => {
    let active = true;
    void getCarePlans().then(result => {
      if (!active) return;
      if (!result.success) {
        setPlansError(result.error);
        setPlansLoading(false);
        return;
      }
      const nextPlans = result.plans.map(displayPlanFromServer).filter((item): item is DisplayCarePlan => Boolean(item));
      if (nextPlans.length !== carePlans.length) {
        setPlansError("The current subscription prices could not be verified.");
      } else {
        setPlans(nextPlans);
      }
      setPlansLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const order = params.get("order");
    const email = params.get("email");
    const planParam = params.get("plan");
    const session = params.get("care_session_id");
    if (order) setOrderNumber(order);
    if (email) {
      setOrderEmail(email);
      setManageEmail(email);
    }
    if (carePlans.some(item => item.name === planParam)) setPlan(planParam as PlanName);
    if (params.get("careTest") === "1" || params.get("sandboxCare") === "1") setTestMode(true);
    if (session) {
      setReturnSessionId(session);
      setStep("processing");
      setModal("subscribe");
      window.history.replaceState({}, "", window.location.pathname);
    }
    if (params.get("care_cancelled")) {
      setMessage(careText(locale, "noSubscriptionCreated"));
      setModal("subscribe");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [locale]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(current => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (!returnSessionId) return;
    let cancelled = false;
    let attempts = 0;
    let timeout = 0;
    async function pollCareStatus() {
      attempts += 1;
      const result = await getCareCheckoutStatus(returnSessionId);
      if (cancelled) return;
      if (result.success && result.subscription) {
        setReturnStatus(result.subscription);
        setStep("success");
        return;
      }
      if (attempts < 12) timeout = window.setTimeout(pollCareStatus, 2500);
    }
    void pollCareStatus();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [returnSessionId]);

  const selectedPlan = useMemo(() => plans.find(item => item.name === plan) ?? carePlans[1], [plans, plan]);
  const selectedPrice = plans.length ? priceFor(selectedPlan, billing) : "";
  const selectedPriceLabel = selectedPrice ? `${selectedPrice.replace(" SEK", "")} ${priceMeta(billing, locale)}` : "";

  function openSubscribeModal(nextPlan: PlanName, trigger: HTMLButtonElement) {
    lastTriggerRef.current = trigger;
    setPlan(nextPlan);
    setStep("verify");
    setCode("");
    setVerificationToken("");
    setMessage("");
    setAttemptId(createAttemptId());
    setResendSeconds(0);
    setModal("subscribe");
  }

  function openManageModal(trigger?: HTMLButtonElement) {
    if (trigger) lastTriggerRef.current = trigger;
    setManageStep("email");
    setManageCode("");
    setManageToken("");
    setSubscriptions([]);
    setCancelTarget(null);
    setCancelReason("");
    setCancelReasonText("");
    setMessage("");
    setManageAttemptId(createAttemptId());
    setModal("manage");
  }

  function closeModal() {
    if (busyAction) return;
    setModal(null);
    setCancelTarget(null);
  }

  async function sendCareCode() {
    if (busyAction) return;
    const email = orderEmail.trim().toLowerCase();
    if (!/^#?\d{3,}$/.test(orderNumber.trim())) {
      setMessage(careText(locale, "orderNumber") + ": " + (locale === "ar" ? "أدخل رقم طلب صالح." : locale === "sv" ? "Ange ett giltigt BlueMind-ordernummer." : "Enter a valid BlueMind order number."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage(careText(locale, "orderEmail") + ": " + (locale === "ar" ? "أدخل بريد الطلب الصحيح." : locale === "sv" ? "Ange en giltig order-e-post." : "Enter a valid order email."));
      return;
    }
    setBusyAction("send-care-code");
    setMessage(locale === "ar" ? "جارٍ إرسال رمز التحقق..." : locale === "sv" ? "Skickar verifieringskod..." : "Sending verification code...");
    try {
      const result = await sendEmailVerificationCode({ email, checkoutAttemptId: attemptId, language: locale });
      if (!result.success) {
        setMessage(translate(result.error));
        return;
      }
      setOrderEmail(result.verification.email);
      setAttemptId(result.verification.checkoutAttemptId);
      setResendSeconds(result.verification.resendAfterSeconds || 60);
      setStep("code");
      setMessage(locale === "ar" ? "تم إرسال رمز التحقق." : locale === "sv" ? "Verifieringskoden har skickats." : "Verification code sent.");
    } finally {
      setBusyAction(null);
    }
  }

  async function verifyCareCode() {
    if (busyAction) return;
    setBusyAction("verify-care-code");
    setMessage(locale === "ar" ? "جارٍ التحقق من البريد الإلكتروني..." : locale === "sv" ? "Verifierar e-post..." : "Verifying email...");
    try {
      const result = await verifyEmailVerificationCode({ email: orderEmail.trim().toLowerCase(), checkoutAttemptId: attemptId, code });
      if (!result.success) {
        setMessage(translate(result.error));
        return;
      }
      setOrderEmail(result.verification.email);
      setAttemptId(result.verification.checkoutAttemptId);
      setVerificationToken(result.verification.verificationToken);
      setStep("review");
      setMessage(locale === "ar" ? "تم التحقق من البريد الإلكتروني." : locale === "sv" ? "E-postadressen har verifierats." : "Email verified.");
    } finally {
      setBusyAction(null);
    }
  }

  async function startCareCheckout() {
    if (busyAction) return;
    setBusyAction("checkout");
    setStep("processing");
    setMessage(locale === "ar" ? "جارٍ فتح Stripe Checkout الآمن..." : locale === "sv" ? "Öppnar säker Stripe Checkout..." : "Opening secure Stripe Checkout...");
    try {
      const result = await createCareStripeCheckout({
        planId: planIdForName(plan),
        billingInterval: billingToApi(billing),
        orderNumber,
        customerEmail: orderEmail,
        checkoutAttemptId: attemptId,
        emailVerificationToken: verificationToken,
        testMode,
      });
      if (!result.success) {
        setMessage(translate(result.error));
        setStep("error");
        return;
      }
      window.location.assign(result.checkout.checkoutUrl);
    } finally {
      setBusyAction(null);
    }
  }

  async function sendManageCode() {
    if (busyAction) return;
    const email = manageEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage(locale === "ar" ? "أدخل بريدًا إلكترونيًا صالحًا." : locale === "sv" ? "Ange en giltig e-postadress." : "Please enter a valid email address.");
      return;
    }
    setBusyAction("send-manage-code");
    setMessage(locale === "ar" ? "جارٍ إرسال رمز التحقق للإدارة..." : locale === "sv" ? "Skickar verifieringskod för hantering..." : "Sending management verification code...");
    try {
      const result = await sendEmailVerificationCode({ email, checkoutAttemptId: manageAttemptId, language: locale });
      if (!result.success) {
        setMessage(translate(result.error));
        return;
      }
      setManageEmail(result.verification.email);
      setManageAttemptId(result.verification.checkoutAttemptId);
      setManageStep("code");
      setMessage(locale === "ar" ? "تم إرسال رمز التحقق." : locale === "sv" ? "Verifieringskoden har skickats." : "Verification code sent.");
    } finally {
      setBusyAction(null);
    }
  }

  async function verifyManageCode() {
    if (busyAction) return;
    setBusyAction("verify-manage-code");
    try {
      const verified = await verifyEmailVerificationCode({ email: manageEmail.trim().toLowerCase(), checkoutAttemptId: manageAttemptId, code: manageCode });
      if (!verified.success) {
        setMessage(translate(verified.error));
        return;
      }
      setManageEmail(verified.verification.email);
      setManageAttemptId(verified.verification.checkoutAttemptId);
      setManageToken(verified.verification.verificationToken);
      const loaded = await loadCareSubscriptions({ email: verified.verification.email, checkoutAttemptId: verified.verification.checkoutAttemptId, emailVerificationToken: verified.verification.verificationToken });
      if (!loaded.success) {
        setMessage(translate(loaded.error));
        return;
      }
      setSubscriptions(loaded.subscriptions);
      setManageStep("list");
      setMessage(loaded.subscriptions.length ? careText(locale, "subscriptionsLoaded") : careText(locale, "noSubscriptions"));
    } finally {
      setBusyAction(null);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget || busyAction) return;
    setBusyAction("cancel");
    setMessage(careText(locale, "updatingRenewal"));
    try {
      const result = await cancelCareSubscription({
        email: manageEmail,
        checkoutAttemptId: manageAttemptId,
        emailVerificationToken: manageToken,
        subscriptionId: cancelTarget.id,
        reason: cancelReason,
        reasonText: cancelReasonText,
      });
      if (!result.success) {
        setMessage(translate(result.error));
        return;
      }
      setSubscriptions(current => current.map(item => item.id === result.subscription.id ? result.subscription : item));
      setCancelTarget(null);
      setMessage(`${careText(locale, "futureRenewalCancelled")} ${formatDate(result.subscription.paidThroughDate, locale)}.`);
    } finally {
      setBusyAction(null);
    }
  }

  return <>
    <section className={`${styles.plansSection} ${pageStyles.enter}`} aria-labelledby="care-plans-title">
      <BillingToggle value={billing} onChange={setBilling} />
      <p className={styles.saving}>{billing === "Yearly" ? annualBillingNote(locale) : monthlyBillingNote(locale)}</p>
      {testMode && <p className={styles.testNotice}>Sandbox Care Test Mode: Stripe will use separate 5 SEK monthly/yearly test prices.</p>}
      {plansLoading && <p className={styles.formNote}>Loading current subscription prices...</p>}
      {plansError && <p className={styles.careVerifyError}>{plansError}</p>}
      <div className={styles.pricing}>
        {plans.map(item => <article key={item.id} className={`${styles.plan} ${item.recommended ? styles.popular : ""}`} aria-labelledby={`care-plan-${item.id}`}>
          <div className={styles.planTop}><span>{item.id}</span>{item.recommended && <span className={styles.badge}>{translate("Recommended")}</span>}</div>
          <h3 id={`care-plan-${item.id}`}>{item.name}</h3>
          <p className={styles.description}>{translate(item.description)}</p>
          <div className={styles.priceSlot}><p key={billing} className={styles.price}><strong>{priceFor(item, billing).replace(" SEK", "")}</strong><span>{priceMeta(billing, locale)}</span></p></div>
          <ul className={styles.featureList}>{item.features.map(feature => <li key={feature}><StarMark className={styles.star} /><span>{translate(feature)}</span></li>)}</ul>
          <button type="button" className={`${buttonClass} ${item.recommended ? buttonStyles.primaryCta : ""}`} disabled={!interactive || plansLoading || Boolean(plansError)} onClick={event => openSubscribeModal(item.name, event.currentTarget)}>{choosePlanLabel(item, locale)}</button>
        </article>)}
      </div>
      <div className={styles.planNotes}>
        <p>{careOptionalNote(locale)}</p>
        <p>{hostingNote(locale)}</p>
      </div>
    </section>

    <CareFaq />

    <div className={styles.manageEntry}>
      <button type="button" className={styles.inlineButton} onClick={event => openManageModal(event.currentTarget)}>{careText(locale, "manageLink")}</button>
    </div>

    {modal && <div className={styles.modalBackdrop} role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busyAction) closeModal(); }}>
      <section ref={modalRef} className={styles.careModal} role="dialog" aria-modal="true" aria-labelledby="care-modal-title" data-no-translate dir={locale === "ar" ? "rtl" : "ltr"}>
        <button type="button" className={styles.modalClose} onClick={closeModal} disabled={Boolean(busyAction)} aria-label={careText(locale, "close")}><span aria-hidden="true">&times;</span></button>

        {modal === "subscribe" && <>
          <p className={styles.modalEyebrow}>{careText(locale, "subscription")}</p>
          <h2 id="care-modal-title">{step === "success" ? careText(locale, "activated") : careText(locale, "subscribeTitle")}</h2>
          {step !== "success" && <div className={styles.modalSummary}><strong>{selectedPlan.name}</strong><span>{testMode ? "5 SEK Sandbox Test" : selectedPriceLabel}</span></div>}
          {step === "verify" && <>
            <p className={styles.formIntro}>{careText(locale, "subscribeIntro")}</p>
            <div className={styles.formGrid}>
              <div className={styles.field}><label htmlFor="care-order-number">{careText(locale, "orderNumber")} <span aria-hidden="true">*</span></label><input id="care-order-number" value={orderNumber} onChange={event => { setOrderNumber(event.target.value); setVerificationToken(""); }} placeholder="#512" required /></div>
              <div className={styles.field}><label htmlFor="care-order-email">{careText(locale, "orderEmail")} <span aria-hidden="true">*</span></label><input id="care-order-email" type="email" value={orderEmail} onChange={event => { setOrderEmail(event.target.value); setVerificationToken(""); }} placeholder="customer@email.com" required /></div>
            </div>
            <p className={styles.formNote}>{careText(locale, "orderNote")}</p>
            <button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={!interactive || plansLoading || Boolean(plansError) || resendSeconds > 0 || Boolean(busyAction)} onClick={sendCareCode}>{resendSeconds > 0 ? `${careText(locale, "resendCode")} ${resendSeconds}s` : careText(locale, "sendCode")}</button>
          </>}
          {step === "code" && <div className={styles.careReview}>
            <h3>{careText(locale, "verifyOrderEmail")}</h3>
            <p className={styles.formNote}>{careText(locale, "codeSentTo")} {orderEmail}.</p>
            <div className={styles.field}><label htmlFor="care-code">{careText(locale, "verificationCode")}</label><input id="care-code" inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" /></div>
            <button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={code.length !== 6 || Boolean(busyAction)} onClick={verifyCareCode}>{careText(locale, "verifyEmail")}</button>
          </div>}
          {step === "review" && <div className={styles.careReview}>
            <h3>{careText(locale, "reviewPlan")}</h3>
            <dl><div><dt>{careText(locale, "plan")}</dt><dd>{selectedPlan.name}</dd></div><div><dt>{careText(locale, "billing")}</dt><dd>{billing}</dd></div><div><dt>{careText(locale, "price")}</dt><dd>{testMode ? "5 SEK Sandbox Test" : selectedPriceLabel}</dd></div><div><dt>{careText(locale, "billingTerms")}</dt><dd>{billing === "Yearly" ? annualBillingNote(locale) : monthlyBillingNote(locale)}</dd></div><div><dt>{careText(locale, "order")}</dt><dd>{orderNumber}</dd></div><div><dt>{careText(locale, "email")}</dt><dd>{orderEmail}</dd></div></dl>
            <button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={Boolean(busyAction)} onClick={startCareCheckout}>{careText(locale, "continueCheckout")}</button>
          </div>}
          {step === "processing" && <div className={styles.careState}><Spinner /><h3>{returnSessionId ? careText(locale, "confirmingSubscription") : careText(locale, "openingCheckout")}</h3><p>{returnSessionId ? careText(locale, "stripeResult") : careText(locale, "keepWindowOpen")}</p></div>}
          {step === "success" && returnStatus && <div className={styles.careState}><SuccessMark /><p>{careText(locale, "confirmedByStripe")}</p><dl><div><dt>{careText(locale, "plan")}</dt><dd>{returnStatus.planName}</dd></div><div><dt>{careText(locale, "billing")}</dt><dd>{returnStatus.billingInterval}</dd></div><div><dt>{careText(locale, "paidThrough")}</dt><dd>{formatDate(returnStatus.paidThroughDate, locale)}</dd></div></dl><button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} onClick={closeModal}>{careText(locale, "close")}</button></div>}
          {step === "error" && <div className={styles.careState}><h3>{careText(locale, "subscriptionError")}</h3><p>{message}</p><button type="button" className={buttonClass} onClick={() => setStep("verify")}>{careText(locale, "tryAgain")}</button></div>}
          {message && step !== "error" && <p className={message.toLowerCase().includes("error") || message.toLowerCase().includes("could not") || message.toLowerCase().includes("تعذر") ? styles.careVerifyError : styles.careVerifySuccess}>{message}</p>}
        </>}

        {modal === "manage" && <>
          <p className={styles.modalEyebrow}>{careText(locale, "subscription")}</p>
          <h2 id="care-modal-title">{careText(locale, "manageTitle")}</h2>
          {manageStep !== "list" && <p className={styles.formIntro}>{careText(locale, "manageIntro")}</p>}
          {manageStep === "email" && <div className={styles.careReview}>
            <div className={styles.field}><label htmlFor="manage-email">{careText(locale, "email")}</label><input id="manage-email" type="email" value={manageEmail} onChange={event => setManageEmail(event.target.value)} placeholder="customer@email.com" /></div>
            <button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={Boolean(busyAction)} onClick={sendManageCode}>{careText(locale, "sendCode")}</button>
          </div>}
          {manageStep === "code" && <div className={styles.careReview}>
            <h3>{careText(locale, "verifyOwnership")}</h3>
            <div className={styles.field}><label htmlFor="manage-code">{careText(locale, "verificationCode")}</label><input id="manage-code" inputMode="numeric" maxLength={6} value={manageCode} onChange={event => setManageCode(event.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
            <button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={manageCode.length !== 6 || Boolean(busyAction)} onClick={verifyManageCode}>{careText(locale, "loadSubscriptions")}</button>
          </div>}
          {manageStep === "list" && <div className={styles.subscriptionList}>
            {subscriptions.length ? subscriptions.map(subscription => <article className={styles.subscriptionCard} key={subscription.id}>
              <div><h3>{subscription.planName}</h3><p>{subscriptionStatusText(subscription, locale)}</p></div>
              <dl><div><dt>{careText(locale, "billing")}</dt><dd>{subscription.billingInterval}</dd></div><div><dt>{careText(locale, "price")}</dt><dd>{subscription.price}</dd></div><div><dt>{careText(locale, "order")}</dt><dd>{subscription.orderNumber}</dd></div><div><dt>{careText(locale, "nextRenewal")}</dt><dd>{subscription.cancelAtPeriodEnd ? careText(locale, "renewalDisabled") : formatDate(subscription.nextRenewalDate, locale)}</dd></div><div><dt>{careText(locale, "paidThrough")}</dt><dd>{formatDate(subscription.paidThroughDate, locale)}</dd></div></dl>
              <button type="button" className={buttonClass} disabled={subscription.cancelAtPeriodEnd || Boolean(busyAction)} onClick={() => { setCancelTarget(subscription); setCancelReason(""); setCancelReasonText(""); }}>{subscription.cancelAtPeriodEnd ? careText(locale, "renewalDisabled") : subscription.billingInterval === "yearly" ? careText(locale, "cancelFutureRenewal") : careText(locale, "cancelSubscription")}</button>
            </article>) : <p>{careText(locale, "noSubscriptions")}</p>}
          </div>}
          {cancelTarget && <div className={styles.cancelPanel}>
            <h3>{careText(locale, "cancelWhy")}</h3>
            <p>{careText(locale, "cancelConfirmNote")}</p>
            <label htmlFor="cancel-reason">{careText(locale, "cancelWhy")}<select id="cancel-reason" value={cancelReason} onChange={event => setCancelReason(event.target.value as CancellationReason)}><option value="">{careText(locale, "reasonOptional")}</option>{(Object.keys(reasonLabels[locale]) as Exclude<CancellationReason, "">[]).map(reason => <option key={reason} value={reason}>{reasonLabels[locale][reason]}</option>)}</select></label>
            <label htmlFor="cancel-reason-text">{careText(locale, "tellUsMore")}<textarea id="cancel-reason-text" value={cancelReasonText} onChange={event => setCancelReasonText(event.target.value)} rows={3} /></label>
            <Link href="/contact" className={styles.inlineButton} onClick={closeModal}>{careText(locale, "contactSupport")}</Link>
            <div className={styles.checkoutActions}><button type="button" className={buttonClass} disabled={Boolean(busyAction)} onClick={() => setCancelTarget(null)}>{careText(locale, "keepSubscription")}</button><button type="button" className={`${buttonClass} ${buttonStyles.primaryCta}`} disabled={Boolean(busyAction)} onClick={confirmCancel}>{careText(locale, "confirmCancellation")}</button></div>
          </div>}
          {message && <p className={message.toLowerCase().includes("error") || message.toLowerCase().includes("could not") || message.toLowerCase().includes("تعذر") ? styles.careVerifyError : styles.careVerifySuccess}>{message}</p>}
        </>}
      </section>
    </div>}
  </>;
}
