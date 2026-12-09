import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import html
import json
from pathlib import Path
import re
from time import sleep
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen


BASE_URL = "https://rugbyfl.com/Clubs/"
SNAPSHOT = Path(__file__).resolve().parents[1] / "lib" / "florida-club-directory.json"
# RugbyFL can show its default state on visiting teams, so validate the county too.
FLORIDA_COUNTIES = set("""
Alachua|Baker|Bay|Bradford|Brevard|Broward|Calhoun|Charlotte|Citrus|Clay|Collier|Columbia|
DeSoto|Dixie|Duval|Escambia|Flagler|Franklin|Gadsden|Gilchrist|Glades|Gulf|Hamilton|Hardee|
Hendry|Hernando|Highlands|Hillsborough|Holmes|Indian River|Jackson|Jefferson|Lafayette|Lake|
Lee|Leon|Levy|Liberty|Madison|Manatee|Marion|Martin|Miami-Dade|Monroe|Nassau|Okaloosa|
Okeechobee|Orange|Osceola|Palm Beach|Pasco|Pinellas|Polk|Putnam|Santa Rosa|Sarasota|Seminole|
St. Johns|St. Lucie|Sumter|Suwannee|Taylor|Union|Volusia|Wakulla|Walton|Washington
""".replace("\n", "").casefold().split("|"))


def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", value)).split())


def fetch(url):
    for attempt in range(2):
        try:
            request = Request(url, headers={"User-Agent": "Florida Rugby History club directory refresh"})
            with urlopen(request, timeout=15) as response:
                return response.read(2_000_000).decode("utf-8", errors="replace")
        except OSError:
            if attempt == 1:
                raise
            sleep(1)


def club_listing(page):
    clubs = {}
    for href, label in re.findall(r'<a href="([^\"]*?/Clubs/Club\.asp\?[^\"]+)"[^>]+class="BitacoraTitulo"[^>]*>(.*?)</a>', page, re.I | re.S):
        query = parse_qs(urlsplit(html.unescape(href)).query)
        club_id = query.get("Club_ID", [""])[0]
        season = query.get("Season_ID", [""])[0]
        if club_id.isdecimal() and season.isdecimal() and clean(label):
            clubs[int(club_id)] = int(season)
    return clubs


def public_website(page):
    match = re.search(r'Website:</strong>\s*</td>\s*<td\b[^>]*>\s*<a\b[^>]*href="([^\"]+)"', page, re.I)
    if not match:
        return None
    url = html.unescape(match[1]).strip()
    try:
        parsed = urlsplit(url)
    except ValueError:
        return None
    if parsed.scheme in ("https", "http") and parsed.hostname and "." in parsed.hostname and not parsed.username:
        return url
    return None


def read_club(club_id, season, archive_keys):
    sleep(0.25)
    source = f"{BASE_URL}Club.asp?Club_ID={club_id}&Season_ID={season}"
    page = fetch(source)
    header = re.search(r'class="SectionTitleMainNoLine">\s*<b>(.*?)</b>\s*</td>\s*</tr>\s*<tr[^>]*>\s*<td[^>]*>(.*?)</td>', page, re.S | re.I)
    if not header:
        return None
    facts = clean(header[2])
    location = re.search(r"\bLocated in (.+?), ([^,]+?), FL\b", facts, re.I)
    if not location or location[2].casefold() not in FLORIDA_COUNTIES:
        return None

    city = {"Gainsville": "Gainesville"}.get(location[1], location[1])
    founded = re.search(r"\bEstablished:\s*(\d{4})\b", facts)
    website = public_website(page)
    entry = {
        "id": club_id,
        "name": clean(header[1]),
        "city": city,
        "county": location[2],
        "source": source,
        "archiveKeys": sorted(archive_keys),
    }
    if founded:
        entry["founded"] = int(founded[1])
    if website:
        entry["website"] = website
    return entry


def main():
    parser = argparse.ArgumentParser(description="Refresh the Florida club directory from RugbyFL.")
    parser.add_argument("--archive-evidence", type=Path, help="Optional historical RugbyFL club IDs and labels from competition pages.")
    args = parser.parse_args()
    previous = json.loads(SNAPSHOT.read_text())["clubs"] if SNAPSHOT.exists() else []
    prior_by_id = {club["id"]: club for club in previous}
    archive_keys = defaultdict(set, {club["id"]: set(club["archiveKeys"]) for club in previous})

    listing = club_listing(fetch(f"{BASE_URL}Clubs_Main.asp"))
    if not listing:
        raise SystemExit("No club links found in the RugbyFL directory.")
    season = max(listing.values())
    club_ids = set(listing) | set(prior_by_id)
    if args.archive_evidence:
        evidence = json.loads(args.archive_evidence.read_text())
        club_ids.update(int(club_id) for club_id in evidence["clubs"])
        for key, candidates in evidence["labels"].items():
            # A label tied to more than one club needs a reviewed assignment.
            if len(candidates) == 1:
                archive_keys[int(next(iter(candidates)))].add(key)

    def refresh(club_id):
        try:
            return read_club(club_id, listing.get(club_id, season), archive_keys[club_id])
        except OSError as error:
            print(f"Club {club_id}: {error}")
            prior = prior_by_id.get(club_id)
            return prior if prior and prior["county"].casefold() in FLORIDA_COUNTIES else None

    with ThreadPoolExecutor(max_workers=4) as pool:
        clubs = [entry for entry in pool.map(refresh, sorted(club_ids)) if entry]
    if not clubs:
        raise SystemExit("No Florida club locations could be confirmed.")

    snapshot = {"checkedOn": date.today().isoformat(), "clubs": clubs}
    pending = SNAPSHOT.with_suffix(".tmp")
    pending.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pending.replace(SNAPSHOT)
    print(f"Stored {len(clubs)} Florida clubs. {len(club_ids) - len(clubs)} source entries had no confirmed Florida location.")


if __name__ == "__main__":
    main()
