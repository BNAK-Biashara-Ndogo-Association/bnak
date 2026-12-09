import { createHash } from "node:crypto";
import { z } from "zod";

export const guestRegistrationToken = z.string().uuid().refine((value) => value[14] === "4");

/** Store a derived owner ID, never the browser's checkout credential. */
export function guestRegistrationOwner(token: string) {
  const hash = createHash("sha256").update("bnak-guest-registration:").update(token).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}
