import Image from "next/image";
import Link from "next/link";
import type { TeamProgram } from "@/lib/team-clubs";
import { clubsBySlug, isTeamName, teamHref, teamSlug } from "@/lib/team-directory";
import teamLogos from "@/lib/team-logos.json";
import { teamPaletteStyle } from "@/lib/team-palette";

type Props = { name: string; slug?: string; size?: 26 | 32 | 44 | 56 | 76 | 180 };
const logos: Record<string, string> = teamLogos;

export function teamLogoAsset(slug: string) {
  return Object.hasOwn(logos, slug) ? logos[slug] : undefined;
}

export function teamProfileLogoSlug(slug: string, program?: TeamProgram) {
  if (!program || (program === "men" && teamLogoAsset(slug))) return slug;
  const keys = clubsBySlug.get(slug)?.programs.get(program);
  return keys?.map(teamSlug).find(teamLogoAsset) ?? slug;
}

export function TeamLogo({ name, slug, size = 32 }: Props) {
  if (!isTeamName(name)) return null;

  const logo = teamLogoAsset(slug ?? teamSlug(name));
  const classes = `team-logo team-logo-${size}`;

  if (logo) {
    return (
      <span className={classes} aria-hidden="true">
        <Image src={`/team-logos/${logo}.webp`} alt="" width={size} height={size} unoptimized />
      </span>
    );
  }

  const [first = "", second] = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const initials = second ? first.slice(0, 1) + second.slice(0, 1) : first.slice(0, 2);

  return <span className={`${classes} team-logo-fallback`} data-initials={initials.toUpperCase()} aria-hidden="true" />;
}

export function TeamLabel({ name, slug, size, linked, accented }: Props & { linked?: boolean; accented?: boolean }) {
  const team = isTeamName(name);
  const palette = accented && team ? teamPaletteStyle(name) : undefined;
  const classes = palette ? "team-label team-label-accent" : "team-label";
  const label = (
    <>
      <TeamLogo name={name} slug={slug} size={size} />
      <span className="team-label-name">{name}</span>
    </>
  );

  return linked && team
    ? <Link className={`${classes} team-label-link`} style={palette} href={teamHref(name)} prefetch={false}>{label}</Link>
    : <span className={classes} style={palette}>{label}</span>;
}
