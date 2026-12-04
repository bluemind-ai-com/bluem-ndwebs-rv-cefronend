import { expect, test, type Page } from "@playwright/test";
import { packages } from "../../app/quote/quote-data";
import { carePlans } from "../../app/care/care-data";

async function setup(page: Page, locale = "en") {
  await page.addInitScript(value => localStorage.setItem("bluemind-language", value), locale);
  await page.route("**/api/pricing/packages", route => route.fulfill({ json: { success: true, packages: packages.map((p, i) => ({ packageId: p.checkoutId, totalAmountOre: [700000,1500000,2500000][i] })) } }));
  await page.route("**/api/care/plans", route => route.fulfill({ json: { success: true, plans: carePlans.map((p,i) => ({ planId: ["care-basic","care-plus","care-pro"][i], name:p.name, currency:"SEK", monthlyAmountOre:p.monthly*100, yearlyAmountOre:p.yearly*100, features:p.features })) } }));
}
for (const locale of ["ar", "sv"]) test(`translated modals remain centered: ${locale}`, async ({page}) => {
  await page.setViewportSize({width:390,height:740}); await setup(page,locale);
  for (const route of ["/quote", "/care"]) {
    await page.goto(route);
    const choose = page.locator("article button").filter({hasText: /Choose|Select|Välj|اختر/}).first();
    await choose.click(); await centered(page);
    if (route === "/care") {
      const close = await page.locator("dialog button").first().boundingBox();
      const eyebrow = await page.locator("dialog [class*='modalEyebrow']").boundingBox();
      expect(eyebrow!.x + eyebrow!.width).toBeLessThan(close!.x);
    }
    await page.screenshot({path:`test-results/checkout/${route.slice(1)}-${locale}.png`});
    await page.keyboard.press("Escape");
  }
});
async function centered(page: Page) {
  const card = page.locator("dialog[open] > :first-child");
  await expect(card).toBeVisible();
  await expect.poll(async () => { const b=await card.boundingBox(); return Math.abs(b!.y+b!.height/2-page.viewportSize()!.height/2); }).toBeLessThan(3);
  const b=await card.boundingBox();
  expect(b!.x).toBeGreaterThanOrEqual(10);
  expect(b!.y).toBeGreaterThanOrEqual(10);
  expect(b!.x+b!.width).toBeLessThanOrEqual(page.viewportSize()!.width-10);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
for (const width of [360,390,430,768,1366]) {
  test(`quote and care centered from scrolled page ${width}`, async ({page}) => {
    await page.setViewportSize({width,height:844}); await setup(page);
    for (const route of ["/quote", "/care"]) {
      await page.goto(route);
      const choose=route==="/quote" ? page.locator("article button").filter({hasText:/Choose|Select/}).first() : page.getByRole("button",{name:"Choose Essential",exact:true});
      await expect(choose).toBeEnabled(); await choose.click();
      await centered(page);
      await expect.poll(() => page.evaluate(()=>document.body.style.position)).toBe("fixed");
      await page.screenshot({path:`test-results/checkout/${route.slice(1)}-${width}.png`});
      await page.keyboard.press("Escape"); await expect(page.locator("dialog[open]")).toHaveCount(0);
      await choose.click(); await centered(page);
      await page.keyboard.press("Escape");
    }
  });
}
test("isolated preview completes order and subscription without API mutations", async ({page})=>{
  await page.setViewportSize({width:390,height:844}); await setup(page);
  const mutations:string[]=[]; page.on("request",r=>{if(r.method()==="POST" && /api\//.test(r.url())) mutations.push(r.url());});
  await page.goto("/checkout-preview");
  await page.getByRole("button",{name:"Showcase Website",exact:true}).click();
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await page.getByLabel("Your name",{exact:true}).fill("Preview Customer");
  await page.getByRole("textbox",{name:"Tell us about your project",exact:true}).fill("A restaurant website with opening hours.");
  await page.getByRole("button",{name:"Continue to Email Verification"}).click();
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(page.getByLabel("Your name",{exact:true})).toHaveValue("Preview Customer");
  await page.getByRole("button",{name:"Continue to Email Verification"}).click();
  await page.getByLabel("Email Address").fill("preview@example.com");
  await page.getByRole("button",{name:"Send verification code",exact:true}).click();
  await page.getByPlaceholder("123456").fill("123456");
  await page.getByRole("button",{name:"Verify Email",exact:true}).click();
  await page.getByRole("button",{name:"Continue to Payment",exact:true}).click();
  await page.getByRole("button",{name:"Preview failure"}).click();
  await expect(page.getByRole("heading",{name:"Payment couldn't be completed."})).toBeVisible();
  await page.getByRole("button",{name:"Try Again",exact:true}).click();
  await page.getByRole("button",{name:"Pay 7,000 SEK",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Demo checkout preview complete"})).toBeVisible();
  await expect.poll(() => page.locator("dialog svg circle").evaluate(el=>getComputedStyle(el).strokeDashoffset)).toBe("0px");
  expect(await page.locator("dialog > div").evaluate(el=>el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({path:"test-results/checkout/preview-order-success.png"});
  await page.getByRole("button",{name:"Close checkout",exact:true}).click();
  await page.getByRole("button",{name:"Choose Essential",exact:true}).click();
  await page.getByLabel("Order Number").fill("512");
  await page.getByLabel("Order Email").fill("preview@example.com");
  await page.getByRole("button",{name:"Send Verification Code",exact:true}).click();
  await page.getByPlaceholder("123456").fill("123456");
  await page.getByRole("button",{name:"Verify Email",exact:true}).click();
  await page.getByRole("button",{name:"Continue to Stripe Checkout",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Subscription preview complete"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"BlueMind Care activated"})).toHaveCount(0);
  expect(mutations).toEqual([]);
});
test("real flow retains details after failure, blocks duplicate submits, and follows backend confirmation", async ({page}) => {
  await page.setViewportSize({width:390,height:844}); await setup(page);
  await page.route("**/api/order-email-verification/send", async route => { const p=route.request().postDataJSON(); await route.fulfill({json:{success:true,verification:{email:p.email,checkoutAttemptId:p.checkoutAttemptId,resendAfterSeconds:1}}}); });
  await page.route("**/api/order-email-verification/verify", async route => { const p=route.request().postDataJSON(); await route.fulfill({json:{success:true,verification:{email:p.email,checkoutAttemptId:p.checkoutAttemptId,verificationToken:"test-proof"}}}); });
  const submissions:Record<string,unknown>[]=[];
  await page.route("**/api/payments/stripe/checkout", async route => {
    submissions.push(route.request().postDataJSON());
    await new Promise(resolve=>setTimeout(resolve,500));
    await route.fulfill({status:503,json:{success:false,error:"Test connection failure"}});
  });
  await page.goto("/quote"); await page.getByRole("button",{name:"Choose This Plan",exact:true}).first().click();
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await page.getByRole("textbox",{name:"Your name",exact:true}).fill("Test Customer");
  await page.getByRole("textbox",{name:"Project / Business Name",exact:true}).fill("Test business");
  await page.getByRole("textbox",{name:"Tell us about your project",exact:true}).fill("A bilingual restaurant website");
  await page.getByRole("button",{name:"Gallery",exact:true}).click();
  await page.setViewportSize({width:390,height:420}); await centered(page);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole("button",{name:"Continue to Email Verification"}).click();
  await page.getByRole("textbox",{name:"Email Address"}).fill("test@example.com");
  await page.getByRole("button",{name:"Send verification code",exact:true}).click();
  await page.getByPlaceholder("123456").fill("123456"); await page.getByRole("button",{name:"Verify Email",exact:true}).click();
  await page.getByRole("button",{name:"Continue to Payment",exact:true}).click();
  await page.getByRole("button",{name:"Pay 7,000 SEK",exact:true}).evaluate(button=>{(button as HTMLButtonElement).click();(button as HTMLButtonElement).click();});
  await expect(page.getByRole("heading",{name:"Opening secure Stripe Checkout..."})).toBeVisible();
  await expect(page.getByText("Test connection failure",{exact:true})).toBeVisible();
  expect(submissions).toHaveLength(1);
  expect(submissions[0]).toMatchObject({customerName:"Test Customer",companyName:"Test business",packageId:"showcase-website",requestedFeatures:["Gallery"],websiteDetails:{additionalNotes:"A bilingual restaurant website"}});
  expect(submissions[0]).not.toHaveProperty("price");
  await page.getByRole("button",{name:"Try Again",exact:true}).click();
  await page.getByRole("button",{name:"Pay 7,000 SEK",exact:true}).click();
  await expect(page.getByText("Test connection failure",{exact:true})).toBeVisible();
  expect(submissions).toHaveLength(2); expect(submissions[1]).toEqual(submissions[0]);
  await page.route("**/api/payments/stripe/sessions/cs_test_confirm",route=>route.fulfill({json:{success:true,status:"confirmed",order:{orderNumber:"#900",paymentMode:"live",stripeLivemode:true}}}));
  await page.goto("/quote?checkout_session_id=cs_test_confirm");
  await expect(page.getByText("#900",{exact:true})).toBeVisible(); await centered(page);
});
