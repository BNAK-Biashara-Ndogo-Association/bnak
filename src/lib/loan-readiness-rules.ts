import { z } from "zod";

export const readinessInputSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessType: z.string().trim().min(2, "Describe your business").max(80),
  county: z.string().trim().min(2, "Enter your county").max(60),
  yearsOperating: z.coerce.number().min(0).max(100),
  monthlySales: z.coerce.number().min(0).max(100_000_000),
  isRegistered: z.boolean(),
  hasMpesaRecords: z.boolean(),
  loanAmount: z.coerce.number().min(1000, "Minimum KSh 1,000").max(50_000_000),
  loanPurpose: z.string().trim().min(5, "Say what the loan is for").max(500),
  repaymentMonths: z.coerce.number().int().min(1).max(120),
});
export type ReadinessInput = z.infer<typeof readinessInputSchema>;

export const checklistSchema = z.object({
  readinessScore: z.number(),
  summary: z.string(),
  items: z.array(z.object({ title: z.string(), detail: z.string(), priority: z.enum(["high", "medium", "low"]), done: z.boolean() })),
  nextSteps: z.array(z.string()),
});
export type Checklist = z.infer<typeof checklistSchema>;
