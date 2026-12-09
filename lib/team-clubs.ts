export const teamPrograms = ["men", "youth", "women"] as const;
export type TeamProgram = (typeof teamPrograms)[number];

export const teamProgramLabels: Record<TeamProgram, string> = {
  men: "Men’s",
  youth: "Youth",
  women: "Women’s",
};

type Club = {
  slug: string;
  name: string;
  programs: Partial<Record<TeamProgram, string[]>>;
  defaultProgram?: TeamProgram;
};

// Club membership from archive labels, competition categories, and the reviewed crest sources.
// A program can contain multiple squads that enter the same competition independently.
// The FYRU directory ties current youth labels to their clubs: https://fyru.org/club-listing-%26-contacts-2
export const teamClubs: Club[] = [
  {
    slug: "boca-raton", name: "Boca Raton Rugby",
    programs: {
      men: ["Boca Raton", "Boca Raton Rugby", "Boca Raton Rugby Football Club", "Boca Raton 'B'", "Boca Raton 'B' 2015", "Boca Raton (D2)", "Boca Raton (D3)", "Boca Raton BARFS", "Boca Raton RFC DII"],
      youth: ["Boca HS Girls", "Boca HS V", "Boca Raton HS", "Boca Jrs U14", "Boca Jrs U16", "Boca Jrs U19", "Boca Raton Jrs Buccaneers U19", "Boca Raton U10", "Boca Raton U12", "Boca Raton U14", "Boca Raton U15", "Boca Raton U16", "Boca Raton U19"],
    },
  },
  {
    slug: "brevard-red-eyes", name: "Brevard Red Eyes",
    programs: { men: ["Brevard Red Eyes", "Brevard (D3)"] },
  },
  {
    slug: "daytona-beach-chestnuts", name: "Daytona Beach Chestnuts",
    programs: { women: ["Daytona Beach Chestnuts"] },
  },
  {
    slug: "daytona-coconuts", name: "Daytona Coconuts",
    programs: { men: ["Daytona Coconuts", "Daytona Beach", "Daytona (D3)", "Daytona (D4)", "Daytona DII", "Daytona Beach Coconuts", "Daytona Beach Coconuts (D3)", "Daytona Beach Coconuts (D4)", "Daytona Beach Rugby Club"] },
  },
  {
    slug: "daytona-youth", name: "Daytona Beach Youth Rugby",
    programs: { youth: ["Daytona HS", "Daytona HS V", "Daytona U19"] },
  },
  // The university lists the women's team as the second program of its Iron Eagles rugby club.
  // https://campusgroups.erau.edu/iewr/home/
  {
    slug: "embry-riddle", name: "Embry-Riddle Rugby",
    programs: {
      men: ["Embry Riddle", "Embry-Riddle Aeronautical University", "Embry-Riddle Iron Eagle Rugby"],
      women: ["Embry Riddle Women", "Embry-Riddle Women’s Rugby", "Embry Riddle W", "Iron Eagles Women’s Rugby Team"],
    },
  },
  {
    slug: "fort-lauderdale-rfc", name: "Fort Lauderdale RFC",
    programs: {
      men: ["Fort Lauderdale RFC", "Ft. Lauderdale 'B'", "Ft. Lauderdale (D2)", "Ft. Lauderdale (D3)", "Ft. Lauderdale DII 'B'", "Ft. Lauderdale Old Boys", "Ft. Lauderdale SN"],
      youth: ["Fort Lauderdale U14", "Fort Lauderdale U16 2027", "Ft. Lauderdale U19", "Fort Lauderdale U19"],
    },
  },
  {
    slug: "fort-miami", name: "Fort Miami Women’s Rugby",
    programs: { women: ["Fort Miami", "Fort Miami - W", "Fort Miami 2015", "Fort Miami (D2)"] },
  },
  {
    slug: "gainesville-hogs", name: "Gainesville Hogs",
    programs: { men: ["Gainesville Hogs", "Gainesville (D3)", "Gainesville (U23)"] },
  },
  {
    slug: "gainesville-w", name: "Gainesville Women’s Rugby",
    programs: { women: ["Gainesville W"] },
  },
  {
    slug: "jacksonville-rugby", name: "Jacksonville Rugby",
    programs: { men: ["Jacksonville Rugby", "Jacksonville (D3)", "Jacksonville D2", "Jacksonville Rugby D3", "Jacksonville Rugby D4"] },
  },
  // The Duval club directory lists the senior women and Wolverines separately from the men's RFC.
  {
    slug: "jacksonville-w", name: "Jacksonville Women’s Rugby",
    programs: { women: ["Jacksonville W", "Jacksonville W 2015"] },
  },
  {
    slug: "jacksonville-wolverines", name: "Jacksonville Wolverines",
    programs: { youth: ["Jacksonville U14", "Jacksonville U16", "Jacksonville U19", "Jacksonville Wolverines U19 2027", "Westside U19"] },
  },
  {
    slug: "key-biscayne-rats", name: "Key Biscayne Rats", defaultProgram: "youth",
    programs: {
      men: ["Key Biscayne Osotes", "Osotes"],
      youth: ["Key Biscayne HS", "Key Biscayne HS V", "Key Biscayne JV", "Key Biscayne U10", "Key Biscayne U12", "Key Biscayne U14", "Key Biscayne U15", "Key Biscayne U16", "Key Biscayne Rats U16", "Key Biscayne U19"],
    },
  },
  {
    slug: "lakeland-lancers", name: "Lakeland Lancers",
    programs: { men: ["Lakeland Lancers", "Lakeland (D3)", "Lakeland (D4)"] },
  },
  {
    slug: "miami-rugby", name: "Miami Rugby Club",
    programs: {
      men: ["Miami RFC", "Miami Rugby", "Miami Rugby 'B'", "Miami Rugby (D2)", "Miami Rugby D4", 'Miami Rugby Men "B"', "Miami Rugby OB", "Miami Rugby Old Body", "Miami Rugby Old Boys"],
      youth: ["Miami Rugby HS", "Miami Rugby HS V", "Miami Rugby U10", "Miami Rugby U12", "Miami Rugby U14", "Miami Rugby U16", "Miami Rugby U19"],
    },
  },
  {
    slug: "miami-tridents", name: "Miami Tridents",
    programs: { men: ["Miami Tridents", "Miami Tridents 'B'", "Miami Tridents (D2)", "Miami Tridents (D4)", "Miami Tridents ARP", "Miami Tridents D1", "Tridents", "Tridents 2nd XV"] },
  },
  {
    slug: "naples", name: "Naples Hammerheads",
    programs: {
      men: ["Naples", "Naples 'B'", "Naples (D2)", "Naples (D4)", "Naples (U23)", "Naples Men", "Hammerheads", "Hammerheads (D3)", "Naples Hammerheads D4"],
      youth: ["Hammerheads U19", "Naples 'A' HS", "Naples 'B' HS", "Naples Bears - HS", "Naples Bears U19", "Naples HS V", "Naples JV", "Naples U19"],
      women: ["Lady Hammerheads", "Lady Hammerheads (D3)"],
    },
  },
  {
    slug: "okapi-wanderers", name: "Okapi Wanderers",
    programs: {
      men: ["Okapi Wanderers", "Okapi (D4)", "Okapi Rugby", "Okapi Rugby OB", "Okapi Wanderers (U23)"],
      youth: ["Okapi HS V", "Okapi JV", "Okapi U10", "Okapi U12", "Okapi U14", "Okapi U14 JJ", "Okapi U15", "Okapi U16", "Okapi U17", "Okapi U19", "Okapi U19 2nd XV", "Okapi U19 Pink", "Okapi U19 White", "Okapi Wanderers U16", "Okapi Wanderers U19"],
    },
  },
  {
    slug: "orlando", name: "Orlando Rugby",
    programs: {
      men: ["Orlando", "Orlando (D2)", "Orlando Griffins D3", "Orlando Griffins D4", "Orlando (U23)", "Orlando Griffins 'B'", "Orlando RFC 'B'"],
      youth: ["Orlando HS", "Orlando HS 'B'", "Orlando HS V", "Orlando JV", "Orlando U19", "Orlando U19 2020"],
      women: ["Orlando W", "Orlando W 2015", "Orlando W (D2)"],
    },
  },
  {
    slug: "palm-beach", name: "Palm Beach Rugby",
    programs: { men: ["Palm Beach", "Palm Beach (D3)", "Palm Beach (U23)"] },
  },
  {
    // South Florida select side confirmed in the Florida Rugby Union's 2026 AGM minutes.
    // https://floridarugby.org/minutes/2026-fru-agm-minutes/
    slug: "phoenix-rugby-7s", name: "Phoenix Rugby 7s",
    programs: { women: ["Phoenix Rugby 7s"] },
  },
  {
    slug: "sarasota-rugby-club", name: "Sarasota Rugby Club",
    programs: {
      men: ["Sarasota Rugby Club", "Sarasota 'B'", "Sarasota (D3)"],
      youth: ["Sarasota Surge U19", "Sarasota U10", "Sarasota U12", "Sarasota U14", "Sarasota U15", "Sarasota U16", "Sarasota U17", "Sarasota U19"],
    },
  },
  {
    slug: "st-pete-pelicans", name: "St Pete Pelicans",
    programs: {
      men: ["St Pete Pelicans", "Bay Area", "Bay Area Pelican (D3)", "Pelican", "Pelican Rugby Legends", 'Pelicans "B"', "Pelicans (D2)", "Pelicans DII", "St Pete Pelicans D3", "St Pete Pelicans D4"],
      youth: ["St. Pete Pelicans U19"],
      women: ["Lady Pelicans", "Lady Pelicans (D3)"],
    },
  },
  {
    slug: "tallahassee-rugby", name: "Tallahassee Rugby",
    programs: { men: ["Tallahassee Rugby", "Tallahassee (D4)", "Tallahassee U23", "FSU B"] },
  },
  {
    slug: "tampa-krewe", name: "Tampa Krewe",
    programs: {
      men: ["Tampa", "Tampa 'B'", "Tampa (D2)", "Tampa (D3)", "Tampa (D4)", "Tampa 2nd XV", "Tampa Bay", "Tampa Krewe", "Tampa Krewe (D2)"],
      youth: ["Tampa HS V", "Tampa Krewe HS", "Tampa U14", "Tampa U16", "Tampa U19"],
      women: ["Tampa Krewe W", "Tampa Krewe Women", "Tampa W", "Tampa W (D2)"],
    },
  },
  {
    slug: "wellington-wizards", name: "Wellington Wizards",
    programs: { youth: ["Wellington U10", "Wellington U12", "Wellington U14", "Wellington U15", "Wellington U16", "Wellington U17", "Wellington U19", "Wellington U19 Girls", "Wellington Wizards U15", "Wizards JV"] },
  },
  {
    slug: "fau", name: "Florida Atlantic University Rugby",
    programs: {
      men: ["FAU", "FAU 'B'", "FAU M", "FAU Alumni", "FAU Alumni 2017-18", "FAU Alumni Rugby", "Owlboys (FAU Alumni)"],
      women: ["FAU W", "FAU W 2014"],
    },
  },
  {
    slug: "fiu", name: "Florida International University Rugby",
    programs: {
      men: ["FIU", "FIU 'B'", "FIU-M", "FIU M 'B'", "FIU Alumni", "FIU Alumni 2015", "FIU Alumni 2018", "FIU Alumni M"],
      women: ["FIU W", "FIU W 2014", "FIU W 2019", "FIU W D2"],
    },
  },
  {
    slug: "fsu", name: "Florida State University Rugby",
    programs: { men: ["FSU", "Florida State", "FSU 2nd XV", "FSU D2", "FSU E-XV", "FSU Emerging XV", "Florida State M 'B'"], women: ["FSU W", "FSU W D2"] },
  },
  {
    slug: "ucf", name: "University of Central Florida Rugby",
    programs: { men: ["UCF", "UCF 'B'", "UCF-M", "UCF Men B"], women: ["UCF W", "UCF W D1", "UCF W D2"] },
  },
  {
    slug: "uf", name: "University of Florida Rugby",
    programs: { men: ["UF", "U of Florida", "UF 'B'", "UF 2nd XV", "UF Men B", "UF-M 2012/13"], women: ["UF W", "UF W D1"] },
  },
  {
    slug: "um", name: "University of Miami Rugby",
    programs: {
      men: ["UM", "UM 'B'", "UM-M", "UM Men 'B'", "UM Alumni", "UM Alumni 2018", "Univ. of Miami Alumni", "Univ. of Miami Men Alumni"],
      women: ["UM W", "UM W 2014", "UM W D2"],
    },
  },
  {
    slug: "usf", name: "University of South Florida Rugby",
    programs: {
      men: ["USF", "USF 'B'", "USF 2nd XV", "USF-M", "USF Alumni", "USF Alumni 2014", "USF Alumni 2018"],
      women: ["USF W", "USF W 2014", "USF W D2"],
    },
  },
  {
    slug: "stu", name: "St. Thomas University Rugby",
    programs: {
      men: ["STU", "St. Thomas", "St. Thomas University", "STU (D1A)", "STU (D2)", "St. Thomas U 1st XV", "St. Thomas U 2nd XV", "St. Thomas U (D1A)", "St. Thomas U (D2)", "St. Thomas U (D1A) 2027", "St. Thomas U (D2) 2027"],
      women: ["St. Thomas W", "STU W", "St. Thomas University Women"],
    },
  },
  {
    slug: "ave-maria", name: "Ave Maria University Rugby",
    programs: { men: ["Ave Maria", "Ave Maria U", "Ave Maria (D4)", "Ave Maria 2015"] },
  },
  {
    slug: "eckerd", name: "Eckerd College Rugby",
    programs: { men: ["Eckerd", "Eckerd Rugby"], women: ["Eckerd W", "Eckerd W 2014", "Eckerd W D2", "Eckerd Sirens"] },
  },
  {
    slug: "fgcu", name: "Florida Gulf Coast University Rugby",
    programs: { men: ["FGCU", "FGCU-M"], women: ["FGCU W", "FGCU W 2014", "Gulf Coast W"] },
  },
  {
    slug: "unf", name: "University of North Florida Rugby",
    programs: { men: ["UNF", "UNF 'B'", "UNF RFC 'B'", "UNF-M", "UNF RFC Alumni"] },
  },
  {
    slug: "cape-pirates", name: "Cape Pirates Rugby",
    programs: { youth: ["Cape Pirates", "Cape JV", "Cape Pirates HS V", "Cape Pirates U12", "Cape Pirates U14", "Cape Pirates U19", "Cape U15", "Cape U17", "Cape U19"] },
  },
  {
    slug: "cardinal-gibbons", name: "Cardinal Gibbons Rugby",
    programs: { youth: ["Cardinal Gibbons", "Card. Gibbons HS V", "Cardinal Gibbons HS", "Cardinal Gibbons JV", "Gibbons U19"] },
  },
  {
    slug: "indian-river", name: "Indian River Rugby",
    programs: { men: ["Indian River"], youth: ["Indian River U19"], women: ["Indian River W"] },
  },
  {
    slug: "jacksonville-axemen", name: "Jacksonville Axemen",
    programs: { men: ["Jacksonville Axemen"] },
  },
  {
    slug: "jupiter-sharks-rugby", name: "Jupiter Sharks Rugby",
    programs: { youth: ["Jupiter HS V", "Jupiter Sharks HS V", "Jupiter Sharks U14", "Jupiter U17", "Jupiter U19"] },
  },
  {
    slug: "key-west-rugby", name: "Key West Rugby",
    programs: { men: ["Key West", "Key West 2020", "Key West Rugby"], youth: ["Key West U19"] },
  },
  {
    slug: "mavericks-rfc", name: "Archbishop McCarthy Rugby",
    programs: { youth: ["Arch McCarthy HS V", "Mavericks HS V", "Mavericks RFC"] },
  },
  {
    slug: "miami-sharks", name: "Miami Sharks",
    programs: { men: ["Miami Sharks", "Miami Sharks Combined"] },
  },
  {
    slug: "ocala", name: "Ocala Rugby Gladiators",
    programs: { men: ["Ocala", "Ocala (D4)"] },
  },
  {
    slug: "orlando-otters", name: "Orlando Otters",
    programs: { men: ["Orlando Otters"] },
  },
  {
    slug: "riviera-beach-hs", name: "Riviera Beach Maritime Academy Rugby",
    programs: { youth: ["Riviera Beach HS", "Riviera Beach HS 'B'", "Riviera Beach HS Girls", "Riviera Beach HS JV", "Riviera Beach HS V", "Riviera Beach JV", "Riviera Beach U16"] },
  },
  {
    slug: "sebastian-river-rugby", name: "Sebastian River Rugby",
    programs: { youth: ["Sebastian HS Girls", "Sebastian River HS V", "Sebastian River U19"] },
  },
  {
    slug: "soflo", name: "South Florida Rugby Club",
    programs: { men: ["SoFlo", "SoFlo (D4)"] },
  },
  {
    slug: "st-thomas-aquinas", name: "St. Thomas Aquinas Rugby",
    programs: { youth: ["St. Thomas Aquinas", "Aquinas HS V", "Aquinas U19", "Saint Thomas HS JV"] },
  },
  {
    slug: "treasure-coast-armada", name: "Treasure Coast Armada",
    programs: { men: ["Treasure Coast Armada", "Treasure Coast OB"], women: ["Treasure Coast Women"] },
  },
  {
    slug: "trojan-rugby", name: "Trojan Rugby Club",
    programs: { youth: ["Trojan Rugby", "Trojans HS", "Trojans U19"] },
  },
  {
    slug: "west-pines-rugby", name: "West Pines Rugby",
    programs: { youth: ["West Pines HS V", "West Pines JV", "West Pines U10", "West Pines U12", "West Pines U14", "West Pines U17", "West Pines U19", "West Pines Wildcats U!6"] },
  },
  {
    slug: "weston-hs", name: "Weston High School Rugby",
    programs: { youth: ["Weston HS", "Weston U19"] },
  },
];
