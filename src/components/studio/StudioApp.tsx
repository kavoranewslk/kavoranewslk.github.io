"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Login } from "./Login";
import { Shell } from "./Shell";
import { fetchSettings, StudioProvider } from "./StudioContext";
import { sb } from "./lib/sb";
import type { Me, Settings } from "./lib/types";
import { DialogOutlet, UIProvider, useUI } from "./ui/UI";

type Phase = { k: "boot" } | { k: "login"; err?: string } | { k: "reset" } | { k: "app"; me: Me; settings: Settings };

export default function StudioApp() {
  return (
    <UIProvider>
      <Gate />
    </UIProvider>
  );
}

/** Auth state machine: boot → login / password-reset → app. */
function Gate() {
  const { toast } = useUI();
  const [phase, setPhase] = useState<Phase>({ k: "boot" });
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const recovering = useRef(false);
  const starting = useRef<Promise<void> | null>(null);

  const start = useCallback(() => {
    if (phaseRef.current.k === "app") return Promise.resolve();
    return (starting.current ||= (async () => {
      const {
        data: { session },
      } = await sb().auth.getSession();
      if (!session) return setPhase({ k: "login" });
      const { data: prof } = await sb().from("profiles").select("id,email,role,display_name").eq("id", session.user.id).maybeSingle();
      if (!prof) {
        await sb().auth.signOut();
        return setPhase({ k: "login", err: "This account is not a Studio staff member." });
      }
      const settings = await fetchSettings();
      setPhase({ k: "app", me: prof as Me, settings });
    })()
      .catch((e) => setPhase({ k: "login", err: e instanceof Error ? e.message : String(e) }))
      .finally(() => {
        starting.current = null;
      }));
  }, []);

  useEffect(() => {
    const h = location.hash;
    if (/type=recovery/.test(h)) recovering.current = true;
    const {
      data: { subscription },
    } = sb().auth.onAuthStateChange((ev) => {
      if (ev === "PASSWORD_RECOVERY") {
        recovering.current = true;
        setPhase({ k: "reset" });
        return;
      }
      // never await Supabase inside this callback — defer
      if (ev === "SIGNED_IN" && !recovering.current) setTimeout(start, 0);
      if (ev === "SIGNED_OUT") setPhase({ k: "login" });
    });
    if (/error_description=/.test(h)) {
      const msg = decodeURIComponent(h.match(/error_description=([^&]+)/)?.[1] || "").replace(/\+/g, " ");
      history.replaceState(null, "", location.pathname);
      setPhase({ k: "login", err: msg });
    } else if (!recovering.current) start();
    return () => subscription.unsubscribe();
  }, [start]);

  if (phase.k === "boot")
    return (
      <div className="boot">
        <div className="spin" />
      </div>
    );
  if (phase.k === "login" || phase.k === "reset")
    return (
      <>
        <title>Kavora Studio</title>
        <Login
          key={phase.k}
          mode={phase.k}
          initialError={phase.k === "login" ? phase.err : ""}
          onResetDone={() => {
            toast("Password updated ✓", "ok");
            recovering.current = false;
            history.replaceState(null, "", location.pathname + "#/dashboard");
            start();
          }}
        />
        <DialogOutlet />
      </>
    );
  return (
    <StudioProvider me={phase.me} settings={phase.settings}>
      <Shell />
      <DialogOutlet />
    </StudioProvider>
  );
}
