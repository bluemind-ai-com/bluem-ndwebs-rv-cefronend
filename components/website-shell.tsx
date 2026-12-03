"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "./home/sections";
import Navigation from "./navigation";
import PageContent from "./page-content";
import { isCustomerPath } from "../app/lib/customer/routes";
import BottomNavigation from "./bottom-navigation";
import RouteScrollState from "./route-scroll-state";
import RouteTransition from "./route-transition";
import MobileSiteNavigation from "./mobile-site-navigation";

function AmbientPageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`site-ambient-shell${className ? ` ${className}` : ""}`}>{children}</div>;
}

export default function WebsiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const customer = isCustomerPath(pathname);
  const excluded = pathname === "/dashboard-preview" || pathname === "/menu" || pathname.startsWith("/demo/restaurant");
  const homePage = pathname === "/";


  if (customer) return <AmbientPageShell className="account-ambient"><RouteScrollState /><RouteTransition>{children}</RouteTransition>{pathname !== "/blue-mind-ai" && <BottomNavigation />}</AmbientPageShell>;
  if (excluded) return children;
  if (pathname === "/sign-in" || pathname === "/login") return <AmbientPageShell className="auth-ambient"><main className="auth-page-main"><RouteScrollState /><RouteTransition>{children}</RouteTransition></main></AmbientPageShell>;
  if (pathname === "/ask-ai") return <AmbientPageShell className="ai-ambient">
    <RouteScrollState />
    <RouteTransition>{children}</RouteTransition>
  </AmbientPageShell>;

  return <MobileSiteNavigation pathname={pathname}>{menu => <AmbientPageShell className={pathname === "/security" || pathname === "/templates" ? "blue-top-ambient" : ""}>
    <RouteScrollState />
    <Navigation menuOpen={menu.open} onMenuOpenChange={menu.setOpen} />
    <PageContent><RouteTransition>{children}</RouteTransition></PageContent>
    {homePage ? null : <Footer textEffects={pathname === "/"} />}
  </AmbientPageShell>}</MobileSiteNavigation>;
}
