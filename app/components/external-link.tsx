import type { ReactNode } from "react";

export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const hostname = URL.parse(href)?.hostname;
  const isClaymores = hostname === "claymoresrfc.com" || hostname === "www.claymoresrfc.com";

  return <a className={className} href={href} rel={isClaymores ? undefined : "nofollow"}>{children}</a>;
}
