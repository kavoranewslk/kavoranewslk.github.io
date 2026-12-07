import { StaticPage, staticMetadata } from "@/components/site/StaticPage";

export const metadata = staticMetadata("contact");

export default function Page() {
  return <StaticPage name="contact" />;
}
