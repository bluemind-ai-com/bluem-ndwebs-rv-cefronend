import ChatWorkspace from "./chat-workspace";
import type { Viewport } from "next";

// Match the first opaque stop of --ai-top-wash, including before hydration.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#d9ecfb" };

export const metadata = { title: "BlueMind AI", robots: { index: false, follow: false } };
export default function AskAiPage() {
  return <ChatWorkspace available ambientPage />;
}
