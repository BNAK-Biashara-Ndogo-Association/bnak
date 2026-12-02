export function MembershipCard({
  name,
  number,
  active = false,
}: {
  name: string;
  number: string;
  active?: boolean;
}) {
  return (
    <section
      aria-label="Digital membership card"
      className="relative isolate w-full overflow-hidden rounded-xl border border-white/15 bg-primary bg-linear-to-br from-primary via-primary to-blue-950 p-5 text-left text-white shadow-md sm:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-36 -z-10 size-80 rounded-full border border-white/15 ring-24 ring-white/5"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-extrabold leading-none">BNAK</p>
          <p className="mt-1 text-xs text-white/85">Biashara Ndogo Association of Kenya</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold">
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${active ? "bg-emerald-300" : "bg-amber-300"}`}
          />
          {active ? "Active" : "Pending activation"}
        </span>
      </div>
      <div className="mt-6 border-t border-white/20 pt-4 sm:mt-8">
        <p className="break-words text-xl font-semibold sm:text-2xl">{name}</p>
        <p className="mt-1 break-words font-mono text-sm tracking-wide text-white/90 sm:text-base">
          {number}
        </p>
      </div>
    </section>
  );
}
