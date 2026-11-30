import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BIASHARA_MONDAY_FEE, isMondayDate, MATERIAL_KINDS, mondayReference, mondayRegistrationSchema } from "@/lib/biashara-monday-rules";
import { isKenyanPhone } from "@/lib/form-rules";
import { createMpesaConfig, MPESA_CALLBACK_ORIGIN } from "@/lib/mpesa-rules";
import { initiateDarajaPayment } from "@/lib/mpesa.server";
import { isReferrerInvalidError, REFERRER_INVALID_MESSAGE } from "@/lib/referral-rules";

export const registerForMonday = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mondayRegistrationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: session } = await context.supabase.from("biashara_monday_sessions").select("id,session_date,published").eq("id", data.sessionId).maybeSingle();
    if (!session?.published) return { ok: false as const, message: "This Monday session is not available." };
    const { data: existing } = await context.supabase.from("biashara_monday_registrations").select("id,reference").eq("session_id", data.sessionId).eq("user_id", context.userId).maybeSingle();
    if (existing) return { ok: true as const, id: existing.id, reference: existing.reference };
    const reference = mondayReference(data.registrationId);
    const { error } = await context.supabase.from("biashara_monday_registrations").insert({
      id: data.registrationId, user_id: context.userId, session_id: data.sessionId, reference,
      full_name: data.fullName, phone: data.phone, email: data.email, fee: BIASHARA_MONDAY_FEE, referral_input: data.referralInput?.trim() || null,
    });
    if (error) { console.error("Monday registration failed", error.message); if (isReferrerInvalidError(error.message)) return { ok: false as const, message: REFERRER_INVALID_MESSAGE }; return { ok: false as const, message: "Registration could not be saved. Please try again." }; }
    return { ok: true as const, id: data.registrationId, reference };
  });

export const startMondayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ registrationId: z.string().uuid(), phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number") }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: reg } = await context.supabase.from("biashara_monday_registrations").select("id,payment_status,reference")
      .eq("id", data.registrationId).eq("user_id", context.userId).maybeSingle();
    if (!reg) return { ok: false as const, message: "Registration not found." };
    if (reg.payment_status === "paid") return { ok: false as const, message: "This session is already paid." };
    const config = createMpesaConfig({
      consumerKey: process.env["MPESA_CONSUMER_KEY"], consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
      passkey: process.env["MPESA_PASSKEY"], shortcode: process.env["MPESA_SHORTCODE"], environment: process.env["MPESA_ENVIRONMENT"],
    });
    if (!config) return { ok: false as const, message: "M-Pesa setup is not complete. No payment has been collected." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "monday", targetId: reg.id, userId: context.userId, amount: BIASHARA_MONDAY_FEE, phone: data.phone,
      description: `BNAK Biashara Monday ${reg.reference}`,
    }, MPESA_CALLBACK_ORIGIN);
  });

export const getMyMonday = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: sessions }, { data: regs }, { data: materials }, { data: profile }] = await Promise.all([
      context.supabase.from("biashara_monday_sessions").select("id,session_date,topic,summary").eq("published", true).order("session_date"),
      context.supabase.from("biashara_monday_registrations").select("id,session_id,reference,payment_status,payment_reference,attended,created_at").eq("user_id", context.userId),
      context.supabase.from("biashara_monday_materials").select("id,session_id,title,kind,storage_path").order("created_at"),
      context.supabase.from("profiles").select("full_name,phone").eq("id", context.userId).maybeSingle(),
    ]);
    const paths = (materials ?? []).map((m) => m.storage_path);
    const signed = paths.length ? (await context.supabase.storage.from("biashara-monday").createSignedUrls(paths, 3600)).data ?? [] : [];
    const urlFor = new Map(signed.map((s) => [s.path, s.signedUrl]));
    return {
      sessions: sessions ?? [],
      registrations: regs ?? [],
      materials: (materials ?? []).map((m) => ({ ...m, url: urlFor.get(m.storage_path) ?? null })),
      profile: { fullName: profile?.full_name ?? "", phone: profile?.phone ?? "", email: String(context.claims["email"] ?? "") },
    };
  });

async function requireAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

export const getMondayAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const [{ data: sessions }, { data: regs }, { data: materials }] = await Promise.all([
      context.supabase.from("biashara_monday_sessions").select("*").order("session_date", { ascending: false }),
      context.supabase.from("biashara_monday_registrations").select("*").order("created_at", { ascending: false }),
      context.supabase.from("biashara_monday_materials").select("*").order("created_at"),
    ]);
    return { sessions: sessions ?? [], registrations: regs ?? [], materials: materials ?? [] };
  });

export const saveMondaySession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionDate: z.string().refine(isMondayDate, "Pick a Monday"), topic: z.string().trim().min(2).max(140), summary: z.string().trim().max(500) }).strict().parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("biashara_monday_sessions").upsert({ session_date: data.sessionDate, topic: data.topic, summary: data.summary }, { onConflict: "session_date" });
    return error ? { ok: false as const, message: error.message } : { ok: true as const };
  });

export const addMondayMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    sessionId: z.string().uuid(), title: z.string().trim().min(2).max(140),
    kind: z.enum(Object.keys(MATERIAL_KINDS) as [keyof typeof MATERIAL_KINDS]), storagePath: z.string().min(3).max(300),
  }).strict().parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (!data.storagePath.startsWith(`${data.sessionId}/`)) return { ok: false as const, message: "Invalid file path." };
    const { error } = await context.supabase.from("biashara_monday_materials").insert({ session_id: data.sessionId, title: data.title, kind: data.kind, storage_path: data.storagePath });
    return error ? { ok: false as const, message: error.message } : { ok: true as const };
  });

export const setMondayAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ registrationId: z.string().uuid(), attended: z.boolean() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("biashara_monday_registrations")
      .update({ attended: data.attended, attended_at: data.attended ? new Date().toISOString() : null }).eq("id", data.registrationId);
    return error ? { ok: false as const, message: error.message } : { ok: true as const };
  });
