/** Saved, unfinished registrations so an applicant can resume later on the same device. */
export const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type KenyaDraft = { kind: "kenya"; applicationId?: string; tier: string; step: number; values: Record<string, unknown>; savedAt: number; pendingSync?: boolean };
export type EacDraft = { kind: "eac"; applicationId?: string; package: string | null; country: string; step: number; form: Record<string, string>; docs: unknown[]; missing: boolean; savedAt: number };
export type RegistrationDraft = KenyaDraft | EacDraft;

export function newestKenyaDraft(local: KenyaDraft | null, remote: KenyaDraft | null) {
  // The server timestamps a write on arrival, so an older request can look newer
  // than an edit still waiting to sync from this device.
  if (local?.pendingSync) return local;
  return remote && (!local || remote.savedAt >= local.savedAt) ? remote : local;
}

export const draftKey = (kind: "kenya" | "eac", userId: string) => `bnak-draft-${kind}:${userId}`;

/** Do not replace a draft during account hydration or before its owner chooses to proceed. */
export function canAutosaveDraft(ownerId: string | undefined, restoredOwner: string | null, awaitingChoice: boolean) {
  return !!ownerId && ownerId === restoredOwner && !awaitingChoice;
}

/** Rejects malformed or expired drafts; steps are clamped to the three-step flow. */
export function parseDraft(raw: string | null, kind: "kenya" | "eac", now = Date.now()): RegistrationDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as RegistrationDraft;
    if (!d || d.kind !== kind || typeof d.savedAt !== "number" || now - d.savedAt > DRAFT_MAX_AGE_MS) return null;
    const step = Math.max(0, Math.min(2, Math.floor(Number(d.step) || 0)));
    if (d.kind === "kenya") return typeof d.tier === "string" && d.values && typeof d.values === "object" ? { ...d, step } : null;
    return typeof d.country === "string" && d.form && typeof d.form === "object" && Array.isArray(d.docs) ? { ...d, step } : null;
  } catch { return null; }
}

export function loadDraft<K extends "kenya" | "eac">(kind: K, userId: string): (K extends "kenya" ? KenyaDraft : EacDraft) | null {
  try { return parseDraft(localStorage.getItem(draftKey(kind, userId)), kind) as never; } catch { return null; }
}
export function saveDraft(userId: string, draft: RegistrationDraft) {
  try { localStorage.setItem(draftKey(draft.kind, userId), JSON.stringify(draft)); } catch { /* storage unavailable */ }
}
export function clearDraft(kind: "kenya" | "eac", userId: string) {
  try { localStorage.removeItem(draftKey(kind, userId)); } catch { /* ignore */ }
}
