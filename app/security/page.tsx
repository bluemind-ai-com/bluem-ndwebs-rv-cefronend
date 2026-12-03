import SecurityPage from "./security-page";
import type { Viewport } from "next";

export const viewport: Viewport = { themeColor: "#174a87" };

export const metadata = {
  title: "Security | BlueMind Web Service",
  description: "Project files, access, backup arrangements, service handover and reporting security concerns to BlueMind Web Service.",
};

export default function SecurityRoute() {
  return <SecurityPage />;
}
