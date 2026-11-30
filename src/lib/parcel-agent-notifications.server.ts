import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";
import { agentServiceLabel, cashServicesActive, whatsappDigits } from "@/lib/parcel-agent-rules";
import { reconcileWhatsappMessage } from "@/lib/whatsapp-webhook.server";

const sendResponseSchema = z.object({ messages: z.array(z.object({ id: z.string().min(1) })).min(1) });

type Application = Tables<"parcel_agent_applications">;

export async function sendParcelAgentApproval(application: Application) {
  const templateName = application.service_category === "parcel" ? "bnak_parcel_agent_approved" : "bnak_agent_approved";
  const { data: notification, error: insertError } = await supabaseAdmin
    .from("parcel_agent_notifications")
    .insert({ application_id: application.id, recipient_phone: application.phone, template_name: templateName })
    .select("*")
    .single();
  if (insertError || !notification) {
    console.error("Parcel approval notification record failed", insertError?.message);
    return { ok: false as const, error: "The application was approved, but the WhatsApp notification could not be recorded." };
  }

  const notificationId = notification.id;

  async function fail(message: string) {
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("parcel_agent_notifications")
      .update({ status: "failed", error: message.slice(0, 2000), failed_at: now, updated_at: now })
      .eq("id", notificationId);
    if (error) console.error("Parcel approval failure update failed", error.message);
    return { ok: false as const, error: message };
  }

  const accessToken = process.env["WHATSAPP_ACCESS_TOKEN"];
  const phoneNumberId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
  const graphVersion = process.env["WHATSAPP_GRAPH_API_VERSION"];
  if (!accessToken || !phoneNumberId || !/^\d+$/.test(phoneNumberId) || !graphVersion || !/^v\d+\.\d+$/.test(graphVersion)) {
    return fail(`WhatsApp Business is not connected. Connect it and approve ${templateName}, then retry.`);
  }

  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: whatsappDigits(application.phone),
        type: "template",
        template: {
          name: templateName,
          language: { code: "en_US" },
          components: [{
            type: "body",
            parameters: [
              { type: "text", text: application.full_name },
              { type: "text", text: application.id.slice(0, 8).toUpperCase() },
              { type: "text", text: agentServiceLabel(application) },
              ...(application.service_category !== "parcel" ? [{ type: "text", text: cashServicesActive(application) ? "Cash provider authorization is recorded. Contact BNAK to arrange verification and onboarding before operating." : "Cash services are not active. Provider authorization is required before cash onboarding and operation. Contact BNAK for next steps." }] : []),
            ],
          }],
        },
      }),
    });
  } catch (error) {
    return fail(`WhatsApp request failed: ${error instanceof Error ? error.message : "network error"}`);
  }

  const responseBody = await response.text();
  if (!response.ok) {
    console.error("WhatsApp approval send failed", response.status);
    return fail(`WhatsApp provider request failed [${response.status}].`);
  }

  let providerMessageId: string;
  try {
    const message = sendResponseSchema.parse(JSON.parse(responseBody)).messages[0];
    if (!message) return fail("WhatsApp returned no message reference.");
    providerMessageId = message.id;
  } catch {
    return fail("WhatsApp accepted the request but returned an unreadable response.");
  }

  const now = new Date().toISOString();
  const { error: acceptedError } = await supabaseAdmin
    .from("parcel_agent_notifications")
    .update({ provider_message_id: providerMessageId, status: "accepted", accepted_at: now, error: null, updated_at: now })
    .eq("id", notificationId);
  if (acceptedError) {
    const ambiguity = `WhatsApp accepted the message, but its reference could not be saved. Do not retry until delivery is reconciled: ${acceptedError.message}`;
    await supabaseAdmin.from("parcel_agent_notifications").update({ status: "accepted", accepted_at: now, error: ambiguity, updated_at: now }).eq("id", notificationId);
    return { ok: false as const, error: ambiguity };
  }

  try {
    await reconcileWhatsappMessage(providerMessageId);
  } catch (error) {
    console.error("WhatsApp status reconciliation failed", error instanceof Error ? error.message : "unknown error");
  }
  return { ok: true as const, providerMessageId };
}
