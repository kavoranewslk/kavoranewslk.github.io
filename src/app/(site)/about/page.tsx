import { StaticPage, staticMetadata } from "@/components/site/StaticPage";

export const metadata = staticMetadata("about");

export default function Page() {
  return <StaticPage name="about" />;
}
