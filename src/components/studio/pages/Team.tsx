"use client";

import { useState } from "react";
import { useLoad, useStudio } from "../StudioContext";
import { fn } from "../lib/sb";
import type { Role, TeamUser } from "../lib/types";
import { ErrorCard, Loading, useUI } from "../ui/UI";

const ROLES: Role[] = ["admin", "editor", "writer"];
const tempPw = () => `Kv-${Math.random().toString(36).slice(2, 10)}`;

export function Team() {
  const { me } = useStudio();
  const { toast, confirm } = useUI();
  const [form, setForm] = useState({ name: "", email: "", pw: tempPw(), role: "writer" as Role });
  const [busy, setBusy] = useState(false);

  const { data, error, loading, reload } = useLoad(async () => {
    if (me.role !== "admin") return [];
    const r = await fn<{ users: TeamUser[] }>("list_users");
    if (!r.ok) throw new Error(r.error);
    return r.users;
  });

  if (me.role !== "admin") return <div className="card">Admins only.</div>;
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorCard>{error}</ErrorCard>;

  return (
    <div className="cols">
      <div className="card">
        <h3>Team members</h3>
        <table className="tbl">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.map((u) => (
              <tr key={u.id}>
                <td>
                  <b>{u.display_name || ""}</b>
                  <div className="small muted">{u.email}</div>
                </td>
                <td>
                  {u.id === me.id ? (
                    <>
                      <span className="pill lang">{u.role}</span> (you)
                    </>
                  ) : (
                    <select
                      style={{ width: "auto" }}
                      defaultValue={u.role}
                      onChange={async (e) => {
                        const x = await fn("set_role", { id: u.id, role: e.target.value });
                        if (x.ok) toast("Role updated ✓", "ok");
                        else toast(x.error, "bad");
                      }}
                    >
                      {ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  )}
                </td>
                <td className="acts">
                  {u.id !== me.id && (
                    <button
                      className="btn sm danger"
                      onClick={async () => {
                        if (!(await confirm("Remove member?", "They will no longer be able to sign in. Their articles stay.", "Remove"))) return;
                        const x = await fn("delete_user", { id: u.id });
                        if (x.ok) {
                          toast("Removed", "ok");
                          reload();
                        } else toast(x.error, "bad");
                      }}
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">
          <b>admin</b> – everything incl. team · <b>editor</b> – all articles, delete, settings · <b>writer</b> – write &amp; publish articles
        </p>
      </div>
      <div className="card">
        <h3>Add a member</h3>
        <label>
          Name
          <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>
          Temporary password
          <input type="text" value={form.pw} onChange={(e) => setForm({ ...form, pw: e.target.value })} />
        </label>
        <label>
          Role
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            <option>writer</option>
            <option>editor</option>
            <option>admin</option>
          </select>
        </label>
        <button
          className="btn primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const x = await fn("create_user", { email: form.email.trim(), password: form.pw, role: form.role, display_name: form.name.trim() });
            setBusy(false);
            if (!x.ok) return toast(x.error, "bad");
            toast("Member added ✓", "ok");
            setForm({ name: "", email: "", pw: tempPw(), role: "writer" });
            reload();
          }}
        >
          Add member
        </button>
        <p className="small muted">Share the email + password with them; they can change it in Settings → My account.</p>
      </div>
    </div>
  );
}
