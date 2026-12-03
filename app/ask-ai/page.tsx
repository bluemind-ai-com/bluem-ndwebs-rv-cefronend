import ChatWorkspace from "./chat-workspace";
import type { Viewport } from "next";

// Match the existing 88%-opaque #174a87 wash composited over white.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#336095" };

export const metadata = { title: "BlueMind AI", robots: { index: false, follow: false } };
export default function AskAiPage() {
  return <ChatWorkspace available ambientPage />;
}
