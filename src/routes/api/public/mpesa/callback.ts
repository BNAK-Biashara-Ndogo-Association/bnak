import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  callbackMetadata,
  createMpesaConfig,
  mpesaCallbackSchema,
  mpesaPhone,
  parseMpesaTransactionDate,
} from "@/lib/mpesa-rules";
import { hashPaymentToken, paymentTokensEqual, verifySuccessfulStkWithDaraja } from "@/lib/mpesa.server";

const callbackQuerySchema = z.object({ paymentId: z.string().uuid(), token: z.string().min(40).max(200) });

export const Route = createFileRoute("/api/public/mpesa/callback")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const query = callbackQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
        if (!query.success) return Response.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 400 });
        const suppliedHash = await hashPaymentToken(query.data.token);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: payment, error: paymentError } = await supabaseAdmin.from("mpesa_payments")
          .select("id,status,purpose,membership_application_id,amount,phone,callback_token_hash,merchant_request_id,checkout_request_id")
          .eq("id", query.data.paymentId).maybeSingle();
        if (paymentError || !payment || !paymentTokensEqual(suppliedHash, payment.callback_token_hash)) {
          return Response.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 401 });
        }
        async function acceptPaidPayment() {
          if (payment?.purpose === "membership" && payment.membership_application_id) {
            try {
              const { completePaidAssistedMembership } = await import("@/lib/assisted-membership.server");
              await completePaidAssistedMembership(payment.membership_application_id);
            } catch (error) {
              console.error("Paid membership follow-up failed", error);
              return Response.json({ ResultCode: 1, ResultDesc: "Membership follow-up pending" }, { status: 503 });
            }
          }
          return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }
        if (payment.status === "paid") return acceptPaidPayment();

        let payload: unknown;
        try { payload = await request.json(); } catch { return Response.json({ ResultCode: 1, ResultDesc: "Invalid JSON" }, { status: 400 }); }
        const parsed = mpesaCallbackSchema.safeParse(payload);
        if (!parsed.success) return Response.json({ ResultCode: 1, ResultDesc: "Invalid callback" }, { status: 400 });
        const callback = parsed.data.Body.stkCallback;
        if (callback.CheckoutRequestID !== payment.checkout_request_id || callback.MerchantRequestID !== payment.merchant_request_id) {
          return Response.json({ ResultCode: 1, ResultDesc: "Payment mismatch" }, { status: 400 });
        }

        let receipt: string | null = null;
        let transactionDate: string | null = null;
        if (callback.ResultCode === 0) {
          const metadata = callbackMetadata(parsed.data);
          const callbackPhone = mpesaPhone(String(metadata.phone ?? ""));
          if (Number(metadata.amount) !== payment.amount || typeof metadata.receipt !== "string" || !callbackPhone || callbackPhone !== payment.phone) {
            return Response.json({ ResultCode: 1, ResultDesc: "Payment details mismatch" }, { status: 400 });
          }
          transactionDate = parseMpesaTransactionDate(metadata.transactionDate);
          if (!transactionDate) return Response.json({ ResultCode: 1, ResultDesc: "Invalid transaction date" }, { status: 400 });
          const config = createMpesaConfig({
            consumerKey: process.env["MPESA_CONSUMER_KEY"],
            consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
            passkey: process.env["MPESA_PASSKEY"],
            shortcode: process.env["MPESA_SHORTCODE"],
            environment: process.env["MPESA_ENVIRONMENT"],
          });
          if (!config || !(await verifySuccessfulStkWithDaraja(config, callback.CheckoutRequestID))) {
            return Response.json({ ResultCode: 1, ResultDesc: "Verification pending" }, { status: 503 });
          }
          receipt = metadata.receipt;
        }

        const { data: finalized, error: finalizeError } = await supabaseAdmin.rpc("finalize_mpesa_payment", {
          p_payment_id: payment.id,
          p_checkout_request_id: callback.CheckoutRequestID,
          p_result_code: callback.ResultCode,
          p_result_description: callback.ResultDesc,
          ...(receipt ? { p_receipt: receipt } : {}),
          ...(transactionDate ? { p_transaction_date: transactionDate } : {}),
        });
        if (finalizeError || !finalized) {
          console.error("M-Pesa payment finalization failed", finalizeError?.message ?? "Payment mismatch");
          return Response.json({ ResultCode: 1, ResultDesc: "Could not save confirmation" }, { status: 500 });
        }
        if (receipt) return acceptPaidPayment();
        return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
      },
    },
  },
});
