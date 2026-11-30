import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MATERIAL_KINDS, type MaterialKind } from "@/lib/biashara-monday-rules";
import { addMondayMaterial, getMondayAdmin, saveMondaySession, setMondayAttendance } from "@/lib/biashara-monday.functions";

const adminQuery = queryOptions({ queryKey: ["biashara-monday-admin"], queryFn: () => getMondayAdmin() });
const inputClass = "mt-1 min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm";

export const Route = createFileRoute("/_authenticated/admin/biashara-monday")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery),
  head: () => ({ meta: [
    { title: "Biashara Monday Administration — BNAK" },
    { name: "description", content: "Manage Biashara Monday sessions, materials, payments and attendance." },
    { property: "og:title", content: "Biashara Monday Administration" },
    { property: "og:description", content: "Sessions, materials, payments and attendance." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MondayAdmin,
});

function MondayAdmin() {
  const { data } = useSuspenseQuery(adminQuery);
  const qc = useQueryClient();
  const save = useServerFn(saveMondaySession);
  const addMaterial = useServerFn(addMondayMaterial);
  const attend = useServerFn(setMondayAttendance);
  const refresh = () => qc.invalidateQueries({ queryKey: adminQuery.queryKey });
  const [session, setSession] = useState({ sessionDate: "", topic: "", summary: "" });
  const [selected, setSelected] = useState(data.sessions[0]?.id ?? "");
  const [material, setMaterial] = useState<{ title: string; kind: MaterialKind; file: File | null }>({ title: "", kind: "notes", file: null });
  const [busy, setBusy] = useState(false);

  async function upload() {
    if (!selected || !material.file || !material.title) return void toast.error("Choose session, title and file.");
    setBusy(true);
    const path = `${selected}/${crypto.randomUUID()}-${material.file.name.replace(/[^\w.-]+/g, "_")}`;
    const { error } = await supabase.storage.from("biashara-monday").upload(path, material.file);
    if (error) { setBusy(false); return void toast.error(error.message); }
    const res = await addMaterial({ data: { sessionId: selected, title: material.title, kind: material.kind, storagePath: path } });
    setBusy(false);
    if (!res.ok) return void toast.error(res.message);
    toast.success("Material added"); setMaterial({ title: "", kind: "notes", file: null }); void refresh();
  }

  const regs = data.registrations.filter((r) => r.session_id === selected);
  return (
    <>
      <PageHeader eyebrow="Administration" title="Biashara Monday" intro="Sessions, materials, payments and attendance." />
      <Section>
        <div className="grid gap-6 lg:grid-cols-2">
          <form className="rounded-2xl border bg-card p-5" onSubmit={async (e) => { e.preventDefault(); const r = await save({ data: session }); if (!r.ok) return void toast.error(r.message); toast.success("Session saved"); void refresh(); }}>
            <h2 className="font-bold">Add or update a Monday session</h2>
            <label className="mt-3 block text-sm">Monday date<input type="date" required className={inputClass} value={session.sessionDate} onChange={(e) => setSession({ ...session, sessionDate: e.target.value })} /></label>
            <label className="mt-3 block text-sm">Topic<input required className={inputClass} value={session.topic} onChange={(e) => setSession({ ...session, topic: e.target.value })} /></label>
            <label className="mt-3 block text-sm">Summary<input className={inputClass} value={session.summary} onChange={(e) => setSession({ ...session, summary: e.target.value })} /></label>
            <Button className="mt-4 h-11" type="submit">Save session</Button>
          </form>
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-bold">Session materials</h2>
            <label className="mt-3 block text-sm">Session<select className={inputClass} value={selected} onChange={(e) => setSelected(e.target.value)}>
              {data.sessions.map((s) => <option key={s.id} value={s.id}>{s.session_date} — {s.topic}</option>)}</select></label>
            <ul className="mt-3 space-y-1 text-sm">{data.materials.filter((m) => m.session_id === selected).map((m) => <li key={m.id}>• {m.title} ({MATERIAL_KINDS[m.kind as MaterialKind]})</li>)}</ul>
            <label className="mt-3 block text-sm">Title<input className={inputClass} value={material.title} onChange={(e) => setMaterial({ ...material, title: e.target.value })} /></label>
            <label className="mt-3 block text-sm">Type<select className={inputClass} value={material.kind} onChange={(e) => setMaterial({ ...material, kind: e.target.value as MaterialKind })}>
              {Object.entries(MATERIAL_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <input type="file" className="mt-3 block text-sm" onChange={(e) => setMaterial({ ...material, file: e.target.files?.[0] ?? null })} />
            <Button className="mt-4 h-11" disabled={busy} onClick={() => void upload()}>Upload material</Button>
          </div>
        </div>
        <div className="mt-8 overflow-x-auto rounded-2xl border bg-card">
          <h2 className="p-4 font-bold">Participants ({regs.length}) · Paid {regs.filter((r) => r.payment_status === "paid").length} · Attended {regs.filter((r) => r.attended).length}</h2>
          <table className="w-full text-sm">
            <thead><tr className="border-t text-left"><th className="p-3">Reference</th><th className="p-3">Name</th><th className="p-3">Phone</th><th className="p-3">Payment</th><th className="p-3">Attended</th></tr></thead>
            <tbody>{regs.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 font-mono">{r.reference}</td><td className="p-3">{r.full_name}</td><td className="p-3">{r.phone}</td>
                <td className="p-3">{r.payment_status === "paid" ? `Paid · ${r.payment_reference}` : "Pending"}</td>
                <td className="p-3"><input type="checkbox" className="size-5" checked={r.attended} onChange={async (e) => { const res = await attend({ data: { registrationId: r.id, attended: e.target.checked } }); if (!res.ok) toast.error(res.message); void refresh(); }} /></td>
              </tr>))}</tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
