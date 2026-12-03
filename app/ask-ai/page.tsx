import ChatWorkspace from "./chat-workspace";
import type { Viewport } from "next";

export const viewport: Viewport = { viewportFit: "auto", themeColor: "#ffffff" };

export const metadata = { title: "BlueMind AI", robots: { index: false, follow: false } };
export default function AskAiPage() {
  return <ChatWorkspace available ambientPage />;
}
