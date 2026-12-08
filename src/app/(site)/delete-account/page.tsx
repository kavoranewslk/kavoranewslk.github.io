import type { Metadata } from "next";
import { DeleteAccount } from "@/components/site/DeleteAccount";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

export const metadata: Metadata = {
  title: "ගිණුම මකන්න | Delete your account — Kavora News",
  description: "Kavora News ගිණුම සහ එහි cloud දත්ත සදහටම මකන්න. Permanently delete your Kavora News account and its data.",
  alternates: { canonical: "/delete-account.html" },
};

export default async function Page() {
  return (
    <SiteShell data={await getSiteData()} page="static">
      <div className="wrap"><div className="page prose"><DeleteAccount /></div></div>
    </SiteShell>
  );
}
