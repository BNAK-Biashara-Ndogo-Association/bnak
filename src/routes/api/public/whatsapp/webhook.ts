import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhookRequest } from "@lovable.dev/webhooks-js";

import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) return Response.json({ error: "WhatsApp webhook verification is not configured." }, { status: 503 });

        let payload: Json;
        try {
          const verified = await verifyWebhookRequest<Json>({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 });
          payload = verified.payload;
        } catch {
          return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
        }

        const deliveryId = request.headers.get("x-lovable-delivery")?.trim();
        const eventName = request.headers.get("x-lovable-event")?.trim();
        if (!deliveryId || !eventName) return Response.json({ error: "Missing delivery or event header." }, { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { processWhatsappEventWithRetry, recoverWhatsappEvents } = await import("@/lib/whatsapp-webhook.server");

        let { data: event, error } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .insert({ delivery_id: deliveryId, event: eventName, payload })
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
