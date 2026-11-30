import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checklistSchema, readinessInputSchema, type Checklist } from "@/lib/loan-readiness-rules";

export const generateLoanReadiness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => readinessInputSchema.parse(input))
  .handler(async ({ data }): Promise<{ checklist?: Checklist; error?: string }> => {
    const apiKey = process.env["OPENAI_API_KEY"];
    const model = process.env["LOAN_READINESS_MODEL"];
    if (!apiKey || !model) return { error: "AI is not configured yet." };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText, Output } = await import("ai");
    const provider = createOpenAI({ apiKey });
    try {
      const result = streamText({
        model: provider.responses(model),
        system:
          "You are a Kenyan MSME loan-readiness advisor for BNAK (Biashara Ndogo Association of Kenya). Produce a practical, personalised checklist of documents and actions a lender in Kenya typically needs (ID, KRA PIN, business registration, M-Pesa/bank statements, records, guarantors, etc.). Mark items done only when the member's details show them. readinessScore is 0-100. Be honest; never promise approval. Use plain English and KSh. 6-10 items, 3-5 next steps.",
        prompt: JSON.stringify(data),
        maxRetries: 0,
        output: Output.object({ schema: checklistSchema }),
        providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
      });
      const checklist = await result.output;
      return { checklist };
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      console.error("loan readiness AI error", status ?? "unknown");
      if (status === 429) return { error: "Too many requests right now. Please try again in a minute." };
      if (status === 402 || status === 403) return { error: "The AI assistant is temporarily unavailable. Please contact BNAK." };
      return { error: "We couldn't generate your checklist. Please try again." };
    }
  });
