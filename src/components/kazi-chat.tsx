import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, Loader2, MessageCircle, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getKaziChat, getKaziListingHistory, sendKaziMessage } from "@/lib/kazi.functions";

const time = (value: string) => new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
type ChatMessage = Awaited<ReturnType<typeof getKaziChat>>["messages"][number];

/** One conversation between a member and the listing partner. memberId is set when the partner replies. */
export function KaziChatThread({ listingId, memberId, messages, userId, onSent }: { listingId: string; memberId: string | null; messages: ChatMessage[]; userId: string; onSent: () => Promise<void> }) {
  const send = useServerFn(sendKaziMessage);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const result = await send({ data: { listingId, memberId, body } });
      if (!result.ok) { setError(result.message); return; }
      window.__lovableEvents?.track?.("project.kazi_chat_message_sent", { role: memberId ? "partner" : "member" });
      setBody(""); await onSent();
    } catch { setError("Your message could not be sent. Please try again."); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-3">
    <ul className="grid max-h-72 gap-2 overflow-y-auto rounded-xl bg-secondary p-3" aria-label="Messages">
      {messages.length === 0 ? <li className="text-sm text-muted-foreground">No messages yet. Say hello and ask about this listing.</li> : messages.map((m) => <li key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.sender_id === userId ? "ml-auto bg-primary text-primary-foreground" : "bg-card"}`}>
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p><p className="mt-1 text-[11px] opacity-70">{time(m.created_at)}</p>
      </li>)}
    </ul>
    <form onSubmit={(event) => void submit(event)} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
      <label className="sr-only" htmlFor={`chat-${listingId}-${memberId ?? "me"}`}>Message</label>
      <input id={`chat-${listingId}-${memberId ?? "me"}`} className="h-11 min-w-0 rounded-xl border bg-background px-3 text-base" maxLength={1000} placeholder="Type a message" value={body} onChange={(event) => setBody(event.target.value)} />
      <Button type="submit" disabled={busy || !body.trim()} aria-label="Send message">{busy ? <Loader2 className="animate-spin" /> : <Send />}</Button>
    </form>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}

/** All Chat with Partner conversations the signed-in user takes part in, as member or partner. */
export function KaziPartnerInbox({ listingTitles }: { listingTitles: Record<string, string> }) {
  const queryClient = useQueryClient();
  const chat = useQuery({ queryKey: ["kazi-chat", "all"], queryFn: () => getKaziChat({ data: { listingId: null } }) });
  const [open, setOpen] = useState<string | null>(null);
  if (!chat.data) return null;
  const threads = new Map<string, ChatMessage[]>();
  for (const m of chat.data.messages) threads.set(`${m.listing_id}:${m.member_id}`, [...(threads.get(`${m.listing_id}:${m.member_id}`) ?? []), m]);
  return <section className="rounded-3xl border bg-card p-5 md:p-6">
    <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-primary"><MessageCircle /> Chat with Partner</h2>
    <p className="mt-1 text-sm text-muted-foreground">Your conversations about BNAK KAZI listings.</p>
    {threads.size === 0 ? <p className="mt-4 text-sm text-muted-foreground">No conversations yet.</p> : <ul className="mt-4 grid gap-3">
      {[...threads.entries()].map(([key, messages]) => {
        const first = messages[0]!;
        const asPartner = first.partner_user_id === chat.data.userId;
        return <li key={key} className="rounded-2xl border p-4">
          <button type="button" className="w-full text-left" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
            <strong className="block text-primary">{listingTitles[first.listing_id] ?? "KAZI listing"}</strong>
            <span className="text-xs text-muted-foreground">{asPartner ? "Member enquiry" : "You and the partner"} · {messages.length} message{messages.length === 1 ? "" : "s"} · last {time(messages[messages.length - 1]!.created_at)}</span>
          </button>
          {open === key ? <div className="mt-3"><KaziChatThread listingId={first.listing_id} memberId={asPartner ? first.member_id : null} messages={messages} userId={chat.data.userId} onSent={() => queryClient.invalidateQueries({ queryKey: ["kazi-chat"] })} /></div> : null}
        </li>;
      })}
    </ul>}
  </section>;
}

const FIELD_LABELS: Record<string, string> = {
  created: "Listing created", title: "Title", kind: "Category", description: "Description", price: "Price", commission_type: "Commission type", commission_value: "Commission",
  image_path: "Image", stock_quantity: "Stock", price_unit: "Selling unit", availability: "Availability", service_details: "Service details", sales_verification: "Sales verification",
  payment_terms: "Payment terms", contact_channels: "Contact options", status: "Status", admin_notes: "Admin notes", reviewed_by: "Reviewer", reviewed_at: "Review time", county: "Location",
};

export function KaziListingHistory({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const history = useQuery({ queryKey: ["kazi-history", listingId], queryFn: () => getKaziListingHistory({ data: { listingId } }), enabled: open });
  return <div className="mt-3">
    <Button size="sm" variant="ghost" className="px-0" aria-expanded={open} onClick={() => setOpen(!open)}><History /> {open ? "Hide edit history" : "Edit history"}</Button>
    {open ? history.isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : <ol className="mt-2 grid gap-2 border-l-2 pl-4 text-xs">
      {(history.data ?? []).map((row) => <li key={row.id}><strong className="text-primary">{time(row.created_at)}</strong> · <span className="capitalize">{row.status}</span><br /><span className="text-muted-foreground">{row.fields.filter((f) => f !== "reviewed_by").map((f) => FIELD_LABELS[f] ?? f).join(", ")}</span></li>)}
    </ol> : null}
  </div>;
}
