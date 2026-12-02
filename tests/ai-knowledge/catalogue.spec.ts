import { expect, test } from "@playwright/test";
import { buildCompanyKnowledge, LAUNCH_OFFER_END, websitePrice } from "../../app/lib/ai/company-knowledge";
import { packages, quoteNotes } from "../../app/quote/quote-data";
import { carePlans } from "../../app/care/care-data";
import faq from "../../app/care/care-faq-data.json";

const now = new Date("2026-12-03T10:00:00Z");
const websiteRows = packages.map((item, index) => ({ packageId: item.checkoutId, totalAmountOre: [700000, 1500000, 2500000][index], currency: "SEK", active: true, requestQuoteOnly: false, testOnly: false, offerActive: true, offerStartsAt: "2026-11-29T00:00:00+01:00", offerEndsAt: LAUNCH_OFFER_END, features: ["OLD ACCOUNT FEATURES MUST NOT BE IMPORTED"] }));
const careRows = carePlans.map(item => ({ name: item.name, currency: "SEK", monthlyAmountOre: item.monthly * 100, yearlyAmountOre: item.yearly * 100 }));
const fetcher: typeof fetch = async (input, options) => {
  expect(options?.cache).toBe("no-store"); expect(options?.body).toBeUndefined();
  expect(options?.redirect).toBe("error");
  expect(options?.headers).toEqual({ Accept: "application/json" });
  return String(input).endsWith("/api/pricing/packages") ? Response.json({ success: true, packages: websiteRows }) : Response.json({ success: true, plans: careRows });
};
const build = (extra: Parameters<typeof buildCompanyKnowledge>[0] = {}) => buildCompanyKnowledge({ now, fetcher, pricingBase: "https://pricing.test", ...extra });

test("shares every published package feature, limit, exclusion, duration and Care FAQ", async () => {
  const result = await build();
  expect(result.websitePackages).toHaveLength(3);
  for (const [index, item] of result.websitePackages.entries()) {
    expect(item.name).toBe(packages[index].title);
    expect(item.sections).toEqual(packages[index].detailSections);
    expect(item.limitsAndFeatures).toEqual(packages[index].features);
    expect(item.estimatedDelivery).toEqual(packages[index].delivery);
  }
  expect(result.websiteTerms).toEqual(quoteNotes);
  expect(result.care.faq).toEqual(faq.en.questions);
  expect(result.care.plans.map(item => item.features)).toEqual(carePlans.map(item => item.features));
  expect(JSON.stringify(result)).not.toContain("OLD ACCOUNT FEATURES");
});
test("current prices match public services; amounts use SEK including VAT, not ore", async () => {
  const result = await build();
  expect(result.websitePackages.map(item => item.price.amount)).toEqual([7000, 15000, 25000]);
  expect(result.care.plans.map(item => [item.price.monthly, item.price.annuallyUpfront])).toEqual([[490, 4900], [990, 9900], [1490, 14900]]);
  for (const item of result.websitePackages) expect(item.price).toMatchObject({ status: "current", currency: "SEK", vatIncluded: true, billing: "one-time", offer: { active: true, endsAt: LAUNCH_OFFER_END } });
  expect(result.care.annualTerms).toContain("remain monthly");
});
test("new service prices reach the assistant without changing instruction text", async () => {
  const result = await build({ fetcher: async input => String(input).endsWith("/packages")
    ? Response.json({ success: true, packages: websiteRows.map(row => ({ ...row, totalAmountOre: 812345, offerActive: false })) })
    : Response.json({ success: true, plans: careRows.map(row => ({ ...row, monthlyAmountOre: 55500, yearlyAmountOre: 555000 })) }) });
  expect(result.websitePackages[0].price.amount).toBe(8123.45);
  expect(result.care.plans[0].price.monthly).toBe(555);
});
test("offer expires exactly at Stockholm midnight, including a stale upstream active flag", () => {
  const before = new Date(Date.parse(LAUNCH_OFFER_END) - 1);
  expect(websitePrice(websiteRows[0], before).offer.active).toBe(true);
  for (const date of [new Date(LAUNCH_OFFER_END), new Date("2028-01-01T00:00:00Z")]) {
    expect(websitePrice(websiteRows[0], date)).toMatchObject({ status: "confirmation-required", amount: null, offer: { active: false } });
  }
  expect(websitePrice({ ...websiteRows[0], offerActive: false, totalAmountOre: 1000000 }, new Date("2027-03-02"))).toMatchObject({ status: "current", amount: 10000, offer: { active: false } });
});
test("failed or malformed catalogue never resurrects an old price from local fallback data", async () => {
  for (const fetcher of [async () => { throw Error("offline"); }, async () => Response.json({ success: true, packages: [{}, {}], plans: [null] })]) {
    const result = await build({ fetcher });
    expect(result.websitePackages.every(item => item.price.amount === null && item.price.status === "confirmation-required")).toBe(true);
    expect(result.care.plans.every(item => item.price.monthly === null)).toBe(true);
    expect(result.websitePackages[2].sections).toEqual(packages[2].detailSections);
  }
});
test("inactive, test-only, quote-only, foreign currency and invalid money are not quoted", () => {
  for (const invalid of [{ active: false }, { testOnly: true }, { requestQuoteOnly: true }, { currency: "USD" }, { totalAmountOre: -1 }, { totalAmountOre: "700000" }, { offerEndsAt: "bad" }]) {
    expect(websitePrice({ ...websiteRows[0], ...invalid }, now).amount).toBeNull();
  }
});
test("duplicate pricing records are ambiguous and fail closed", async () => {
  const result = await build({ fetcher: async () => Response.json({ success: true, packages: [...websiteRows, websiteRows[0]], plans: [...careRows, careRows[0]] }) });
  expect(result.websitePackages[0].price.amount).toBeNull();
  expect(result.care.plans[0].price.monthly).toBeNull();
});
test("knowledge contains no action tools and explicitly handles information conflicts", async () => {
  const result = await build();
  expect(result.company.capabilities).toMatchObject({ submitOrder: false, takePayment: false, issueInvoice: false, deleteData: false });
  expect(result.instructions).toContain("NO order, payment, invoice");
  expect(result.sourcePolicy.conflicts).toHaveLength(3);
  expect(result.instructions).toContain("Do not claim chats are never retained");
});
