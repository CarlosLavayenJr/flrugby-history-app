import type { ReactNode } from "react";

function isClaymoresWebsite(href: string) {
  try {
    const { hostname } = new URL(href);
    return hostname === "claymoresrfc.com" || hostname === "www.claymoresrfc.com";
  } catch {
    return false;
  }
}

export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <a className={className} href={href} rel={isClaymoresWebsite(href) ? undefined : "nofollow"}>{children}</a>;
}
