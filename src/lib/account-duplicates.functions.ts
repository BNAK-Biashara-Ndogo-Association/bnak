import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const inputSchema = z.object({
  idNumber: z.string().trim().max(40).regex(/^[A-Za-z0-9]+(?:[ -][A-Za-z0-9]+)*$/).optional(),
  email: z.string().trim().toLowerCase().email().max(255).optional(),
});

export const checkDuplicateAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: field, error } = await supabaseAdmin.rpc("find_signup_duplicate", {
      ...(data.idNumber ? { p_id_number: data.idNumber } : {}),
      ...(data.email ? { p_email: data.email } : {}),
    });
    if (error) throw new Error("Could not check existing accounts. Please try again.");
    return { field };
  });
