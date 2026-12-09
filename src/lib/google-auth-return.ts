import { EAC_COUNTRIES, EAC_PACKAGES } from "@/lib/eac-rules";
import { parseRegistrationMode, type RegistrationMode } from "@/lib/registration-mode";
import { getMembershipTier } from "@/lib/site-data";

export const GOOGLE_RETURN_KEY = "bnak-google-return";

export function googleRegistrationTarget(input: { tier?: string | undefined; eac?: string | undefined; eacCountry?: string | undefined; partner?: string | undefined; kazi?: string | undefined; who?: RegistrationMode | undefined }) {
  if (input.kazi === "1") return "/kazi";
  if (input.partner === "county" || input.partner === "national") return `/partners?tier=${input.partner}#register`;
  const eacPackage = EAC_PACKAGES.find((item) => item.id === input.eac);
  const eacCountry = input.eacCountry && (EAC_COUNTRIES as readonly string[]).includes(input.eacCountry) ? input.eacCountry : undefined;
  if (eacPackage || eacCountry) {
    const params = new URLSearchParams();
    if (eacPackage) params.set("package", eacPackage.id);
    if (eacCountry) params.set("country", eacCountry);
    return `/member/eac?${params}`;
  }
  const tier = input.tier ? getMembershipTier(input.tier) : undefined;
  const params = new URLSearchParams();
  if (tier) params.set("tier", tier.id);
  if (tier || input.who === "other") params.set("who", input.who ?? "self");
  return params.size ? `/join?${params}` : "/join";
}

/** Only known registration paths may be restored; never permit external redirects. */
export function safeGoogleReturn(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/join";
  const url = new URL(value, "https://bnak.invalid");
  if (url.origin !== "https://bnak.invalid") return "/join";
  if (url.pathname === "/auth") return "/auth";
  if (url.pathname === "/kazi") return "/kazi";
  if (url.pathname === "/join") return googleRegistrationTarget({ tier: url.searchParams.get("tier") ?? undefined, who: parseRegistrationMode(url.searchParams.get("who")) });
  if (url.pathname === "/partners") return googleRegistrationTarget({ partner: url.searchParams.get("tier") ?? undefined });
  if (url.pathname === "/member/eac") return googleRegistrationTarget({ eac: url.searchParams.get("package") ?? undefined, eacCountry: url.searchParams.get("country") ?? undefined });
  return "/join";
}

export function googleReturnAfterSignIn(value: string | null, hasActiveMembership: boolean) {
  const destination = safeGoogleReturn(value);
  if (!hasActiveMembership) return destination;

  const url = new URL(destination, "https://bnak.invalid");
  if (url.pathname !== "/join" || url.searchParams.get("who") === "other") return destination;
  const params = new URLSearchParams();
  const tier = url.searchParams.get("tier");
  if (tier) params.set("tier", tier);
  if (url.searchParams.get("who")) params.set("who", "self");
  return params.size ? `/auth?${params}` : "/auth";
}
