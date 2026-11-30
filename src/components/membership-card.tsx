export function MembershipCard({ name, number, active = false }: { name: string; number: string; active?: boolean }) {
  return <section aria-label="Digital membership card" className="mx-auto mt-5 max-w-md rounded-lg border bg-primary p-6 text-left text-primary-foreground">
    <p className="font-display text-xl font-bold">BNAK</p>
    <p className="text-xs">Biashara Ndogo Association of Kenya</p>
    <p className="mt-5 font-semibold">{name}</p>
    <p className="mt-2 break-all font-mono text-lg">{number}</p>
    <p className="mt-4 text-xs">{active ? "KYC verified · Payment recorded · Membership active" : "Application saved · Verification and activation pending"}</p>
  </section>;
}