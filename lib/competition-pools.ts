// Pool membership from the linked RugbyFL season pages, keyed by competition and
// archived team label. Only reviewed pools are displayed.
export const competitionPools: Partial<Record<number, Record<string, string[]>>> = {
  187: {
    North: ["FSU", "UF", "UCF"],
    South: ["MAU", "USF", "FAU"],
  },
  191: {
    Combo: ["Ft. Lauderdale (D3)", "Pelicans (D3)", "Tampa (D3)", "Orlando (D3)"],
    North: ["Jacksonville", "FSU B", "Claymores", "Gainesville", "Daytona"],
    South: ["Palm Beach", "Brevard", "Sarasota", "Hammerheads", "Lakeland"],
  },
};
