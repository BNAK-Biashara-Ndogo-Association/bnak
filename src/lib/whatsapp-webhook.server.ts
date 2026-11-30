import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json, Tables } from "@/integrations/supabase/types";

const statusPayloadSchema = z.object({
  entry: z.array(z.object({
    changes: z.array(z.object({
      value: z.object({
        statuses: z.array(z.object({
          id: z.string().min(1),
          status: z.enum(["sent", "delivered", "read", "failed"]),
          timestamp: z.string().optional(),
          errors: z.array(z.unknown()).optional(),
        }).passthrough()).optional(),
      }).passthrough(),
    }).passthrough()),
  }).passthrough()),
}).passthrough();

type WebhookEvent = Tables<"whatsapp_webhook_events">;
type Notification = Tables<"parcel_agent_notifications">;
type NotificationUpdate = Database["public"]["Tables"]["parcel_agent_notifications"]["Update"];

const STATUS_RANK: Record<string, number> = { pending: 0, accepted: 1, sent: 2, delivered: 3, read: 4, failed: 5 };

function providerTime(timestamp: string | undefined): string | null {
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return new Date(seconds * 1000).toISOString();
}

function mergedErrors(existing: Notification["delivery_errors"], incoming: unknown[] | undefined): Json {
  const combined = [...(Array.isArray(existing) ? existing : []), ...(incoming ?? [])];
  const deduplicated = [...new Map(combined.map((item) => [JSON.stringify(item), item])).values()];
  return JSON.parse(JSON.stringify(deduplicated)) as Json;
}

async function deferEvent(event: WebhookEvent, message: string, delaySeconds = 60) {
  const now = Date.now();
  const { error } = await supabaseAdmin.from("whatsapp_webhook_events").update({
    processed_at: null,
    processing_error: message.slice(0, 2000),
    attempt_count: event.attempt_count + 1,
    next_attempt_at: new Date(now + delaySeconds * 1000).toISOString(),
  }).eq("id", event.id);
  if (error) throw new Error(`Could not schedule WhatsApp event retry: ${error.message}`);
}

async function processEvent(event: WebhookEvent): Promise<boolean> {
  if (event.processed_at) return false;
  if (event.event !== "whatsapp.status") {
    const { error } = await supabaseAdmin.from("whatsapp_webhook_events").update({ processed_at: new Date().toISOString(), processing_error: null }).eq("id", event.id);
    if (error) throw new Error(error.message);
    return false;
  }

  const parsed = statusPayloadSchema.safeParse(event.payload);
  if (!parsed.success) {
    const { error } = await supabaseAdmin.from("whatsapp_webhook_events").update({ processed_at: new Date().toISOString(), processing_error: "Unrecognised WhatsApp status payload" }).eq("id", event.id);
    if (error) throw new Error(error.message);
    return false;
  }

  const statuses = parsed.data.entry.flatMap((entry) => entry.changes.flatMap((change) => change.value.statuses ?? []));
  let waitingForOutbound = false;

  for (const status of statuses) {
    const { data: notification, error: readError } = await supabaseAdmin
      .from("parcel_agent_notifications")
      .select("*")
      .eq("provider_message_id", status.id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!notification) {
      waitingForOutbound = true;
      continue;
    }

    const timestamp = providerTime(status.timestamp);
    const patch: NotificationUpdate = {
      delivery_errors: mergedErrors(notification.delivery_errors, status.errors),
      updated_at: new Date().toISOString(),
    };
    const currentRank = STATUS_RANK[notification.status] ?? 0;
    const incomingRank = STATUS_RANK[status.status] ?? 0;
    const canAdvance = status.status === "failed"
      ? !["delivered", "read"].includes(notification.status)
      : notification.status !== "failed" && incomingRank >= currentRank;
    if (canAdvance) patch.status = status.status;
    if (status.status === "sent") patch.sent_at = notification.sent_at ?? timestamp;
    if (status.status === "delivered") patch.delivered_at = notification.delivered_at ?? timestamp;
    if (status.status === "read") patch.read_at = notification.read_at ?? timestamp;
    if (status.status === "failed") {
      patch.failed_at = notification.failed_at ?? timestamp;
      patch.error = "WhatsApp reported a delivery failure. See the recorded provider errors.";
    }

    const { error: updateError } = await supabaseAdmin.from("parcel_agent_notifications").update(patch).eq("id", notification.id);
    if (updateError) throw new Error(updateError.message);
  }

  if (waitingForOutbound) {
    await deferEvent(event, "Waiting for the outbound WhatsApp message reference to be saved.");
    return true;
  }

  const { error } = await supabaseAdmin.from("whatsapp_webhook_events").update({
    processed_at: new Date().toISOString(),
    processing_error: null,
    attempt_count: event.attempt_count + 1,
  }).eq("id", event.id);
  if (error) throw new Error(error.message);
  return false;
}

export async function processWhatsappEventWithRetry(event: WebhookEvent): Promise<{ ok: boolean; scheduled: boolean }> {
  try {
    const scheduled = await processEvent(event);
    return { ok: true, scheduled };
  } catch (error) {
    const delaySeconds = Math.min(3600, 60 * 2 ** Math.min(event.attempt_count, 6));
    await deferEvent(event, error instanceof Error ? error.message : "WhatsApp event processing failed", delaySeconds);
    return { ok: false, scheduled: false };
  }
}

export async function recoverWhatsappEvents(): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("whatsapp_webhook_events")
    .select("*")
    .is("processed_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .order("received_at", { ascending: true })
    .limit(3);
  if (error) throw new Error(error.message);
  for (const event of data) await processWhatsappEventWithRetry(event);
}

export async function reconcileWhatsappMessage(providerMessageId: string): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("whatsapp_webhook_events")
    .select("*")
    .eq("event", "whatsapp.status")
    .is("processed_at", null)
    .contains("payload", { entry: [{ changes: [{ value: { statuses: [{ id: providerMessageId }] } }] }] })
    .order("received_at", { ascending: true })
    .limit(10);
  if (error) throw new Error(error.message);
  for (const event of data) await processWhatsappEventWithRetry(event);
}
