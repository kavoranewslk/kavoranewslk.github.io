import { StudioClient } from "./StudioClient";

/** /studio/ — the whole Studio is a client-side app (auth + data come from Supabase at runtime). */
export default function StudioPage() {
  return <StudioClient />;
}
