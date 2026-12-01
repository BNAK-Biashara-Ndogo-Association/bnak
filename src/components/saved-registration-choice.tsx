import { ArrowRight, Package, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

type DiscardAction = () => void | Promise<void>;

export function DiscardRegistrationButton({ onDiscard, disabled, ...button }: Pick<ButtonProps, "className" | "disabled" | "size" | "variant"> & { onDiscard: DiscardAction }) {
  const confirming = useRef(false);
  const [pending, setPending] = useState(false);

  async function discard() {
    if (disabled || confirming.current) return;
    confirming.current = true;
    setPending(true);
    try {
      await onDiscard();
    } catch {
      toast.error("Could not finish discarding your draft. Please try again.");
    } finally {
      confirming.current = false;
      setPending(false);
    }
  }

  return <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button {...button} type="button" disabled={disabled || pending}><Trash2 />Discard draft &amp; go home</Button>
    </AlertDialogTrigger>
    <AlertDialogContent className="w-[calc(100%-2rem)] rounded-xl">
      <AlertDialogHeader>
        <AlertDialogTitle>Discard this draft?</AlertDialogTitle>
        <AlertDialogDescription>Your saved answers will be cleared and you’ll return to the homepage. Submitted applications and payments are kept.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel type="button">Keep draft</AlertDialogCancel>
        <AlertDialogAction type="button" disabled={disabled || pending} onClick={() => void discard()}>Discard and go home</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function SavedRegistrationChoice({ packageName, step, totalSteps = 3, busy = false, onContinue, onDiscard, onSwitch }: {
  packageName: string; step?: number; totalSteps?: number; busy?: boolean;
  onContinue: () => void; onDiscard: DiscardAction; onSwitch?: () => void;
}) {
  return <section aria-label="Saved registration choices" className="mx-auto grid w-full max-w-2xl gap-4 px-5 py-10">
    <h2 className="font-display text-2xl font-bold text-primary">You have a saved registration</h2>
    <p className="text-muted-foreground">{packageName}{step === undefined ? "" : ` · Step ${step + 1} of ${totalSteps}`}</p>
    <div className="grid gap-3">
      <Button className="h-auto min-h-12 whitespace-normal" disabled={busy} onClick={onContinue}><ArrowRight />Continue saved registration</Button>
      <DiscardRegistrationButton variant="outline" className="h-auto min-h-12 whitespace-normal" disabled={busy} onDiscard={onDiscard} />
      {onSwitch ? <Button variant="outline" className="h-auto min-h-12 whitespace-normal" disabled={busy} onClick={onSwitch}><Package />Switch package</Button> : null}
    </div>
    <p className="text-sm text-muted-foreground">Existing registrations, payments and member numbers are kept. Only discarding clears your saved answers.</p>
  </section>;
}
