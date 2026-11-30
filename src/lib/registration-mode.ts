export const REGISTRATION_MODES = ["self", "other"] as const;
export type RegistrationMode = (typeof REGISTRATION_MODES)[number];

/** Only "self" or "other" are accepted; anything else falls back to the default flow. */
export function parseRegistrationMode(value: unknown): RegistrationMode | undefined {
  return REGISTRATION_MODES.includes(value as RegistrationMode) ? (value as RegistrationMode) : undefined;
}

/** A choice made on Join opens the matching account form without asking again. */
export function accountModeForRegistration(who: RegistrationMode | undefined): "signin" | "create" {
  if (who === "self") return "create";
  return "signin";
}

export function shouldAskRegistrationTarget(who: RegistrationMode | undefined): boolean {
  return who === undefined;
}
