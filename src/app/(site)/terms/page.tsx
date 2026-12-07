import { StaticPage, staticMetadata } from "@/components/site/StaticPage";

export const metadata = staticMetadata("terms");

export default function Page() {
  return <StaticPage name="terms" />;
}
