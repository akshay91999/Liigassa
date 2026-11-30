"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useToast } from "@/Components/ui/Toast";
import { useDialog } from "@/Components/ui/form";
import { api, ApiError } from "@/lib/api-client";

interface UserRow { _id: string; name: string; email: string; phone: string | null; role: string; teamId: string | null; disabled: boolean }
interface TeamLite { _id: string; name: string }

export default function AdminUsers() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [teams, setTeams] = useState<TeamLite[]>([]);
  const EMPTY = { role: "owner" as "owner" | "admin", name: "", email: "", phone: "", password: "", teamId: "" };
  const [form, setForm] = useState(EMPTY);
  const [me, setMe] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const load = useCallback(async () => {
    const [u, t] = await Promise.all([
      api<{ users: UserRow[]; me: string }>("/api/admin/users"),
      api<{ teams: TeamLite[] }>("/api/admin/teams"),
    ]);
    setUsers(u.users);
    setMe(u.me);
    setTeams(t.teams);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      const { teamId, ...rest } = form;
      await api("/api/admin/users", { body: form.role === "admin" ? rest : { ...rest, teamId } });
      toast(`${form.role === "admin" ? "Admin" : "Owner"} account created. Share the login details privately.`, "success");
      setForm(EMPTY);
      setErrors({});
      load();
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fieldErrors ?? {}); toast(err.message, "error"); }
    }
  }

  async function toggle(u: UserRow) {
    if (!u.disabled && u.role === "admin" && !(await dialog.confirm({ title: `Disable admin ${u.name}?`, message: "They'll be signed out immediately.", confirmLabel: "Disable", tone: "danger" }))) return;
    try { await api(`/api/admin/users/${u._id}`, { method: "PATCH", body: { disabled: !u.disabled } }); load(); }
    catch (err) { toast((err as Error).message, "error"); }
  }

  async function resetPassword(u: UserRow) {
    const password = await dialog.prompt({ title: `New password for ${u.name}`, message: `At least ${u.role === "admin" ? 10 : 8} characters. Share it with them privately.`, inputType: "text", confirmLabel: "Set password" });
    if (!password) return;
    try { await api(`/api/admin/users/${u._id}`, { method: "PATCH", body: { password } }); toast("Password updated", "success"); }
    catch (err) { toast((err as Error).message, "error"); }
  }

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="table" title="Accounts" subtitle="Admins run the league and the auction. Team owners bid; each team has one owner account." />
      <Panel title={form.role === "admin" ? "New admin" : "New team owner"}>
        <div className="mb-4 flex gap-2" role="radiogroup" aria-label="Account type">
          {(["owner", "admin"] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={form.role === r} onClick={() => { setForm({ ...form, role: r }); setErrors({}); }}
              className={`px-4 py-1.5 font-cond text-xs tracking-[0.2em] uppercase ${form.role === r ? "bg-crimson text-white" : "bg-ink text-cream/70"}`}>
              {r === "owner" ? "Team owner" : "Admin"}
            </button>
          ))}
        </div>
        {form.role === "admin" && <p className="mb-4 border-l-2 border-gold bg-gold/10 p-2 text-xs">Admins can approve players, run the auction, change purses and manage every account. Only add people you trust.</p>}
        <form onSubmit={create} className={`grid gap-4 ${form.role === "admin" ? "md:grid-cols-4" : "md:grid-cols-5"}`}>
          <Field label="Name" error={errors.name?.[0]}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" error={errors.email?.[0]}><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Temporary password" error={errors.password?.[0]}><Input type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          {form.role === "owner" && (
            <Field label="Team" error={errors.teamId?.[0]}>
              <Select value={form.teamId} onValueChange={(v) => setForm({ ...form, teamId: v })} placeholder="Choose a team"
                options={teams.map((t) => ({ value: t._id, label: t.name }))} />
            </Field>
          )}
          <div className="md:col-span-5"><SmallButton type="submit" tone="primary">{form.role === "admin" ? "Create admin" : "Create owner"}</SmallButton></div>
        </form>
      </Panel>

      <div className="mt-6 overflow-x-auto border border-white/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
            <tr><th className="p-3 text-left">Name</th><th className="p-3 text-left">Email</th><th className="p-3 text-left">Role</th><th className="p-3 text-left">Team</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {users.map((u) => (
              <tr key={u._id} className={u.disabled ? "opacity-50" : ""}>
                <td className="p-3">{u.name}{u._id === me && <span className="ml-2 font-cond text-[10px] tracking-wider text-gold uppercase">You</span>}{u.disabled && <span className="ml-2 font-cond text-[10px] tracking-wider text-cream/50 uppercase">Disabled</span>}</td>
                <td className="p-3 text-cream/70">{u.email}</td>
                <td className="p-3 uppercase">{u.role}</td>
                <td className="p-3">{teams.find((t) => t._id === u.teamId)?.name ?? "—"}</td>
                <td className="p-3 text-right">
                  {u._id !== me && (
                    <div className="flex justify-end gap-2">
                      <SmallButton onClick={() => resetPassword(u)}>Reset password</SmallButton>
                      <SmallButton tone={u.disabled ? "default" : "danger"} onClick={() => toggle(u)}>{u.disabled ? "Enable" : "Disable"}</SmallButton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
