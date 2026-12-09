export function MembershipDiscountField({ code, discount, disabled, onChange }: {
  code: string;
  discount: number | null;
  disabled: boolean;
  onChange: (code: string) => void;
}) {
  return <fieldset disabled={disabled} className="grid gap-2 rounded-xl border bg-card p-4 text-left text-sm">
    <label className="grid gap-2 font-semibold">
      Discount code (optional)
      <input
        className="min-h-11 w-full rounded-lg border bg-background px-3 py-2 font-normal"
        value={code}
        onChange={(event) => onChange(event.target.value)}
        maxLength={64}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={discount === null}
      />
    </label>
    <p aria-live="polite" className={discount === null ? "text-destructive" : "text-muted-foreground"}>
      {discount === null ? "Enter a valid discount code or clear the field." : discount ? `KSh ${discount} discount applied.` : null}
    </p>
  </fieldset>;
}
