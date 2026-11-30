import { createFileRoute } from "@tanstack/react-router";

import type { Json } from "@/integrations/supabase/types";

const MAX_WEBHOOK_BYTES = 4 * 1024 * 1024;

async function readWebhookBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_WEBHOOK_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: ({ request }) => {
        const verifyToken = process.env["WHATSAPP_WEBHOOK_VERIFY_TOKEN"];
        const query = new URL(request.url).searchParams;
        const challenge = query.get("hub.challenge");
        if (!verifyToken || query.get("hub.mode") !== "subscribe" || query.get("hub.verify_token") !== verifyToken || !challenge) {
          return new Response("Forbidden", { status: 403 });
        }
        return new Response(challenge, { headers: { "Content-Type": "text/plain" } });
      },
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_APP_SECRET"];
        if (!secret) return Response.json({ error: "WhatsApp webhook verification is not configured." }, { status: 503 });
        const signature = request.headers.get("x-hub-signature-256");
        if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
          return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
        }
        const body = await readWebhookBody(request);
        if (!body) return Response.json({ error: "Invalid webhook body size." }, { status: 413 });
        const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
        const signatureBytes = Uint8Array.from(signature.slice(7).match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
        if (!(await crypto.subtle.verify("HMAC", key, signatureBytes, body))) {
          return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
        }
        let payload: Json;
        try {
          payload = JSON.parse(new TextDecoder().decode(body)) as Json;
        } catch {
          return Response.json({ error: "Invalid JSON." }, { status: 400 });
        }
        const digest = await crypto.subtle.digest("SHA-256", body);
        const deliveryId = `meta:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { processWhatsappEventWithRetry, recoverWhatsappEvents } = await import("@/lib/whatsapp-webhook.server");

        let { data: event, error } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .insert({ delivery_id: deliveryId, event: "whatsapp.status", payload })
          .select("*")
          .single();
        if (error?.code === "23505") {
          const existing = await supabaseAdmin.from("whatsapp_webhook_events").select("*").eq("delivery_id", deliveryId).single();
          event = existing.data;
          error = existing.error;
        }
        if (error || !event) {
          console.error("WhatsApp webhook inbox write failed", error?.message);
          return Response.json({ error: "The webhook could not be stored." }, { status: 500 });
        }

        const result = await processWhatsappEventWithRetry(event);
        if (!result.ok) return Response.json({ error: "The webhook is stored and scheduled for retry." }, { status: 500 });
        await recoverWhatsappEvents();
        return Response.json({ received: true, scheduled: result.scheduled });
      },
    },
  },
});
