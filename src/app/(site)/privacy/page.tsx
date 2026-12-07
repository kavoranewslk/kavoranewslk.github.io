import { StaticPage, staticMetadata } from "@/components/site/StaticPage";

export const metadata = staticMetadata("privacy");

export default function Page() {
  return <StaticPage name="privacy" />;
}
