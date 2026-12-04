export type QuoteDetailSection = {
  title: string;
  items: string[];
};

export type QuotePackage = {
  id: string;
  checkoutId: string;
  title: string;
  description: string;
  price: string;
  priceNote: string;
  delivery: string;
  features: string[];
  assistant?: { name: string; description: string };
  detailSections: QuoteDetailSection[];
  cta: string;
  recommended?: boolean;
  visibleFeatures: number;
  offerActive?: boolean;
  offerEndsAt?: string | null;
};

export const packages: QuotePackage[] = [
  {
    id: "01",
    checkoutId: "showcase-website",
    title: "Showcase Website",
    description: "A professional website to showcase your business and help customers reach you.",
    price: "7,000 SEK",
    priceNote: "One-time payment · VAT included",
    delivery: "Estimated delivery: 5–10 calendar days",
    features: [
      "Up to 7 content pages",
      "2 languages",
      "Custom design for your brand",
      "Mobile, tablet and desktop layouts",
      "Light and dark modes",
      "Service showcase and contact form",
    ],
    detailSections: [
      { title: "More included", items: [
        "Show services, prices, images and work.",
        "Contact form that sends enquiries to the site owner's email.",
        "Social links and phone and WhatsApp buttons when provided.",
        "Business address, opening hours and site map.",
        "Save the visitor's light or dark mode choice.",
        "Basic SEO, image optimization and loading-speed improvements.",
        "Sitemap setup and Google Search Console connection.",
        "Domain connection and website publishing.",
        "Two rounds of changes within the agreed scope.",
        "Website-use guidance at handover.",
        "Fixes for implementation errors for 30 days after launch.",
      ] },
      { title: "What we do", items: ["Website design and development, agreed page content entry, contact-form testing and publishing."] },
      { title: "Client responsibility", items: ["Provide the logo, images, copy, business information, approved translations and required service accounts."] },
      { title: "Not included", items: ["Online payments, bookings, a store or a generative AI assistant."] },
    ],
    cta: "Choose This Plan",
    visibleFeatures: 6,
  },
  {
    id: "02",
    checkoutId: "business-website",
    title: "Business Website",
    description: "Let customers book and pay online while you manage appointments with ease.",
    price: "15,000 SEK",
    priceNote: "One-time payment · VAT included",
    delivery: "Estimated delivery: 15–30 calendar days",
    features: [
      "Up to 12 content pages",
      "5 languages",
      "Customer website and private admin portal",
      "Online booking and Stripe payments",
      "Email confirmations and notifications",
      "BlueMind AI Assistant",
    ],
    assistant: {
      name: "BlueMind AI Assistant",
      description: "An AI assistant from BlueMind that answers visitors' questions using your business information and helps them through the booking steps.",
    },
    detailSections: [
      { title: "Customer website", items: [
        "Design tailored to the business identity and responsive on every device.",
        "Arabic language and right-to-left layout support.",
        "Light and dark modes.",
        "Services, prices, images and service duration.",
        "Choose a service, staff member and available time.",
        "Prevent double booking for the same time slot.",
        "Guest booking with email confirmation.",
        "Secure email verification and booking links.",
        "Email confirmations and secure follow-up links.",
        "Booking details, past and upcoming appointments and payment status in email.",
        "Reschedule, change or request cancellation according to the business policy.",
        "Secure link for managing a guest booking.",
        "Add an appointment to a calendar.",
        "Full payment or deposit through the business Stripe account.",
        "Additional currencies on request, subject to supported and enabled payment currencies.",
        "Email confirmations for booking, payment, reminders, changes and cancellation.",
      ] },
      { title: "BlueMind AI Assistant", items: [
        "An AI assistant from BlueMind that answers visitors' questions using your business information and helps them through the booking steps.",
        "Services, prices, opening hours and booking policies.",
        "Guide visitors to the right service or booking page.",
        "Support for the five website languages.",
      ] },
      { title: "Admin website", items: [
        "Protected access and staff permissions.",
        "Daily, weekly and monthly booking calendar.",
        "Add, edit, cancel and reschedule bookings manually.",
        "Manage services, prices, durations and staff.",
        "Set opening hours, breaks and holidays.",
        "Track customers, booking history and recent activity.",
        "Show recently active users based on actual activity and a defined reporting period.",
        "Booking, status and successful-payment statistics.",
        "Track deposits, remaining balances and refund status.",
        "Admin notifications for new bookings.",
        "Manage booking policies and business information used by BlueMind AI Assistant.",
      ] },
      { title: "Delivery", items: [
        "Domain connection and publishing.",
        "Basic SEO and image optimization.",
        "Booking, payment, permissions and email testing.",
        "Two rounds of changes within the agreed scope.",
        "Admin portal training.",
        "Fixes for implementation errors for 30 days after launch.",
      ] },
      { title: "Clarification", items: [
        "Account, booking and admin pages are included and do not count toward the 12 content-page limit.",
        "The number of branches, staff and services is agreed in the project proposal and is not unlimited.",
      ] },
      { title: "Client responsibility", items: ["Provide content, images, prices, translations, booking and cancellation policies, service accounts and manage the business after handover."] },
      { title: "Not included", items: ["A product store, inventory and shipping; custom POS or accounting integrations. Custom integrations and out-of-scope extensions are quoted separately."] },
    ],
    cta: "Choose This Plan",
    recommended: true,
    visibleFeatures: 6,
  },
  {
    id: "03",
    checkoutId: "online-store",
    title: "Online Store",
    description: "A complete storefront and admin portal to manage products, orders and shipping—with two BlueMind AI assistants.",
    price: "25,000 SEK",
    priceNote: "One-time payment · VAT included",
    delivery: "Estimated delivery: 20–40 calendar days",
    features: [
      "Up to 20 content pages",
      "10 languages",
      "Customer storefront and private admin portal",
      "Stripe payments and shipping integration",
      "Product, inventory and order management",
      "Two BlueMind AI assistants: shopping assistance and admin guidance",
    ],
    detailSections: [
      { title: "Customer storefront", items: [
        "Design tailored to the store identity and responsive on computer, tablet and mobile.",
        "Arabic language and right-to-left layout support.",
        "Light and dark modes with the visitor's choice saved.",
        "Categories, search and filters by product type.",
        "Product images, descriptions, prices and options such as sizes and colours.",
        "Wishlist, shopping cart and discount codes.",
        "Guest checkout with email confirmation.",
        "Secure email verification and order links.",
        "Email confirmations and secure follow-up links.",
        "Order details, addresses and status by email.",
        "Secure email links for order follow-up.",
        "Payment through the store owner's Stripe account.",
        "Payment methods and currencies supported and enabled for the account.",
        "Clear successful and failed payment states with retry support.",
        "Prevent buying more than the available stock.",
        "One compatible shipping-company integration through a ready-made connection.",
        "Shipping prices, regions and store-pickup option.",
        "Order status and tracking number when available.",
        "Cancellation, return or exchange request according to the store policy.",
        "Email confirmation for orders, payments, shipping updates, cancellation and refunds.",
      ] },
      { title: "Admin website", items: [
        "Protected access and staff accounts with defined permissions.",
        "Add products, images, descriptions and categories.",
        "Edit prices, discounts, sizes and colours.",
        "Manage quantities and inventory.",
        "Hide or delete products.",
        "Track customers, orders and payments.",
        "Update or cancel an order.",
        "Process refunds through the payment gateway.",
        "Message the customer about a problem or delay.",
        "Manage shipping and tracking numbers.",
        "Alerts for new orders and low stock.",
        "Sales, order and top-product statistics.",
        "Edit store information and policies used by the assistant.",
      ] },
      { title: "BlueMind AI shopping assistant", items: [
        "Suggest products from the store catalogue.",
        "Compare products and explain differences.",
        "Help choose sizes using the available size charts.",
        "Show product images and links and guide the customer to checkout.",
        "Answer shipping and return questions from store policies.",
        "Direct the customer to the administration when no answer is available.",
        "Do not invent reviews, customer photos or product information.",
        "Payment is completed on the secure payment page.",
      ] },
      { title: "BlueMind AI admin guidance assistant", items: [
        "Explain dashboard buttons and functions.",
        "Explain how to add products, edit prices and manage orders.",
        "Help the team understand how to use the system.",
        "It is guidance only; automatic changes on behalf of the administration are not included.",
        "Customer AI cannot access private admin data.",
      ] },
      { title: "AI cost", items: [
        "The price includes setting up the assistants and connecting them to the store owner's provider account.",
        "The store owner pays AI usage directly according to the provider's usage model.",
        "AI credits and monthly provider invoices are not included. Usage limits and budget alerts are agreed during setup.",
      ] },
      { title: "Products and pages", items: [
        "We do not add the client's products, images or descriptions.",
        "We deliver both sites ready and train the client to add products and manage them.",
        "Up to 20 content pages as needed; pages are not added just to fill the limit.",
        "Product pages are generated when products are added and do not count toward the 20 content-page limit.",
        "Catalogue size, platform capacity and hosting are agreed before implementation. Products are not promised as unlimited.",
      ] },
      { title: "Delivery", items: [
        "Domain connection and publishing.",
        "Basic SEO and image optimization.",
        "Purchase, payment, inventory, permissions, shipping and email testing.",
        "Testing the assistants within the agreed functions.",
        "Two rounds of changes within the agreed scope.",
        "Store-management training and a short usage guide.",
        "Fixes for implementation errors for 30 days after launch.",
      ] },
      { title: "Client responsibility", items: ["Add and manage products, images, descriptions, prices, inventory and translations; approve store policies; prepare payment, shipping, AI and other service accounts; and manage orders, shipping and customer service after handover."] },
      { title: "Not included", items: ["Product entry or photography, daily store operations, advertising campaigns, fulfilment or human customer support. Service booking systems and custom POS or accounting integrations are quoted separately."] },
    ],
    cta: "Choose This Plan",
    visibleFeatures: 6,
  },
];

export const quoteNotes = [
  { title: "Pricing", text: "All prices include VAT. One-time website development fee." },
  { title: "External costs", text: "Domain, hosting, payment processing, shipping, paid email/SMS services, AI usage and third-party subscriptions are charged separately where applicable." },
  { title: "Delivery times", text: "Delivery times are estimates in calendar days and may be shorter. The timeline starts on the agreed project start date after receiving the required content and access. We confirm the delivery schedule before work begins. Additional scope or delays in required materials and third-party approvals may affect the schedule." },
  { title: "Languages", text: "The number of languages covers preparing the website versions; the client provides or approves the content and translations. Paid professional translation is not automatically included." },
  { title: "Changes and support", text: "Two rounds of changes are included within the agreed scope. 30-day support is for fixing implementation errors and does not include new features or ongoing maintenance. Later maintenance is optional and quoted separately." },
  { title: "Cancellation and refunds", text: "Cancelling a booking or order does not automatically mean a refund; these are separate processes according to the business policy and payment status." },
];

export const interestOptions = [...packages.map(item => item.title), "Not Sure Yet"];
export const timelineOptions = ["As soon as possible", "Within 1–2 weeks", "Within 1 month", "Flexible"];
