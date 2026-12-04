"use client";
import { useState } from "react";
import PurchaseFlow from "../quote/purchase-flow";
import { packages } from "../quote/quote-data";
import CareSubscriptionFlow from "../care/care-subscription-flow";

export default function CheckoutPreview() {
  const [selected, setSelected] = useState<(typeof packages)[number] | null>(null);
  return <main style={{ padding: "140px 24px 80px", maxWidth: 840, margin: "auto" }}>
    <h1>Checkout preview</h1>
    <p>Isolated demonstration. No messages, orders, subscriptions or payments are sent.</p>
    {packages.map(item => <button key={item.checkoutId} onClick={() => setSelected(item)} style={{ margin: 8, padding: 16 }}>{item.title}</button>)}
    {selected && <PurchaseFlow selectedPackage={selected} onClose={() => setSelected(null)} preview />}
    <h2>Subscription preview</h2>
    <CareSubscriptionFlow preview />
  </main>;
}
