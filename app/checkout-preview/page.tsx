import { notFound } from "next/navigation";
import CheckoutPreview from "./preview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout preview", robots: { index: false, follow: false } };

export default function Page() {
  if (process.env.VERCEL_ENV === "production" || (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview")) notFound();
  return <CheckoutPreview />;
}
