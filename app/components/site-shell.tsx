"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "./external-link";

function SiteHeader({ pathname }: { pathname: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const onMatchPage = pathname === "/matches" || pathname.startsWith("/matches/");
  const onTeamPage = pathname === "/teams" || pathname.startsWith("/teams/");
  const onCompetitionPage = pathname === "/competitions" || pathname.startsWith("/competitions/");

  useEffect(() => {
    if (!menuOpen) return;

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [menuOpen]);

  return (
    <header
      className="masthead"
      ref={header}
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuToggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (menuOpen && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
      }}
    >
      <div className="wrap topbar">
        <Link className="brand" href="/" aria-label="Florida Rugby home" onClick={() => setMenuOpen(false)}>
          <span className="brand-lockup">
            <Image src="/brand/florida-rugby-nav.png" width={202} height={114} alt="" />
          </span>
        </Link>
        <button
          className="mobile-nav-toggle"
          type="button"
          ref={menuToggle}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="mobile-nav-icon" aria-hidden="true"><span /></span>
        </button>
        <nav
          className="main-nav"
          id="main-navigation"
          aria-label="Main navigation"
          data-open={menuOpen}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setMenuOpen(false);
          }}
        >
          <Link className="nav-item" href="/matches" aria-current={onMatchPage ? "page" : undefined}>Matches</Link>
          <Link className="nav-item" href="/teams" aria-current={onTeamPage ? "page" : undefined}>Teams</Link>
          <Link className="nav-item" href="/competitions" aria-current={onCompetitionPage ? "page" : undefined}>Competitions</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="site">
      <SiteHeader key={pathname} pathname={pathname} />
      {children}
      <footer>
        <div className="wrap site-footer-content">
          <span>Florida Rugby History</span>
          <span>Historical match stats from <ExternalLink href="https://rugbyfl.com/">RugbyFL</ExternalLink></span>
        </div>
      </footer>
    </div>
  );
}
