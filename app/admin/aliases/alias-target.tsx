"use client";

import { useState } from "react";
import { SiteSelect } from "@/app/components/site-select";

export function AliasTarget({ options }: { options: { value: string; label: string }[] }) {
  const [value, setValue] = useState("");
  return <SiteSelect name="target" label="Club program" value={value} onChange={setValue}
    options={options} searchLabel="Find a club program" />;
}
