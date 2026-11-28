export type Billing = "Monthly" | "Yearly";
export const carePlans = [
  { id: "01", name: "BlueMind Essential", monthly: 490, yearly: 4900, recommended: false, description: "Essential care to keep your website maintained and up to date.", features: ["Website uptime monitoring and alerts.", "Scheduled backups and backups before significant changes.", "Routine technical maintenance and monthly link and contact-form checks.", "Up to 60 minutes of website updates per month.", "Email support."] },
  { id: "02", name: "BlueMind Plus", monthly: 990, yearly: 9900, recommended: true, description: "Ongoing care and updates for your growing business.", features: ["Everything in Essential.", "Up to 100 minutes of website updates per month in total.", "Monthly performance and mobile-layout review.", "Higher priority for routine update requests.", "Monthly summary of completed work."] },
  { id: "03", name: "BlueMind Pro", monthly: 1490, yearly: 14900, recommended: false, description: "Extended care for websites that need regular attention.", features: ["Everything in Plus.", "Up to 150 minutes of website updates per month in total.", "Highest priority for routine update requests.", "Monthly improvement recommendations and planning.", "Monthly summary of completed work."] },
] as const;
export type PlanName = typeof carePlans[number]["name"];
export const planDetails = [
  "Each plan covers one existing website.",
  "Update time covers agreed text, image, price, menu and opening-hours changes, plus small adjustments to existing sections.",
  "Technical assessment, implementation, testing and publishing of requested changes count toward the update allowance. Routine computer startup and account login do not.",
  "The listed routine maintenance and checks are separate from the update allowance.",
  "Implementing improvements identified during reviews uses the update allowance.",
  "Fixing errors introduced by our own work does not use the customer's update allowance.",
  "Larger requests are estimated before work starts. Extra charges require customer approval.",
  "New pages, major features, hosting, domains and paid third-party services are quoted separately.",
  "Critical incidents are prioritised by severity across all plans.",
] as const;
// Business policies must be confirmed before a care plan starts. No cancellation
// or automated plan-change policy is assumed by this frontend inquiry page.
export const carePolicy = {
  cancellation: "Cancellation terms will be confirmed before your plan starts.",
  planChanges: "Contact us to discuss a plan change. Availability and terms will be confirmed before any change.",
};
export const priceFor = (plan: typeof carePlans[number], billing: Billing) => `${(billing === "Monthly" ? plan.monthly : plan.yearly).toLocaleString("en-US")} SEK`;
