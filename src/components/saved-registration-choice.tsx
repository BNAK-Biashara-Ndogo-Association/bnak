import { ArrowRight, RotateCcw, Package } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SavedRegistrationChoice({ packageName, step, totalSteps = 3, busy = false, onContinue, onFresh, onSwitch }: {
  packageName: string; step?: number; totalSteps?: number; busy?: boolean;
  onContinue: () => void; onFresh: () => void; onSwitch?: () => void;
}) {
  return <section aria-label="Saved registration choices" className="mx-auto grid w-full max-w-2xl gap-4 px-5 py-10">
    <h2 className="font-display text-2xl font-bold text-primary">You have a saved registration</h2>
    <p className="text-muted-foreground">{packageName}{step === undefined ? "" : ` · Step ${step + 1} of ${totalSteps}`}</p>
    <div className="grid gap-3">
      <Button className="h-auto min-h-12 whitespace-normal" disabled={busy} onClick={onContinue}><ArrowRight />Continue saved registration</Button>
      <Button variant="outline" className="h-auto min-h-12 whitespace-normal" disabled={busy} onClick={onFresh}><RotateCcw />Discard draft & start fresh — same package</Button>
      {onSwitch ? <Button variant="outline" className="h-auto min-h-12 whitespace-normal" disabled={busy} onClick={onSwitch}><Package />Switch package</Button> : null}
    </div>
    <p className="text-sm text-muted-foreground">Existing registrations, payments and member numbers are kept. Only discarding clears your saved answers.</p>
  </section>;
}