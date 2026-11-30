import { useEffect, useRef, useState } from "react";
import { Camera, FileUp, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { LOAN_DOCUMENT_TYPES, LOAN_FILE_TYPES, LOAN_MAX_FILE_BYTES, validLoanFileHeader, type LoanDocument } from "@/lib/loan-rules";

export function LoanDocuments({ documents, onChange, onBusy }: { documents: LoanDocument[]; onChange: (documents: LoanDocument[]) => void; onBusy: (busy: boolean) => void }) {
  const [kind, setKind] = useState<LoanDocument["kind"]>("statement");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const urls = useRef<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  useEffect(() => () => { urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  async function upload(file?: File) {
    if (!file || busy) return;
    setError("");
    if (documents.length >= 5) { setError("You can add up to 5 documents."); return; }
    if (file.name.length > 150 || !LOAN_FILE_TYPES.includes(file.type) || file.size <= 0 || file.size > LOAN_MAX_FILE_BYTES || !validLoanFileHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.type)) {
      setError("Choose a valid PDF, JPG, PNG or WebP file up to 10 MB."); return;
    }
    setBusy(true); onBusy(true);
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) throw new Error("Sign in before uploading documents.");
      const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const path = `${data.user.id}/loans/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("kyc-docs").upload(path, file, { contentType: file.type });
      if (uploadError) throw new Error("Upload failed. Please try again.");
      onChange([...documents, { path, name: file.name, kind }]);
      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file); urls.current.push(url);
        setPreviews((current) => ({ ...current, [path]: url }));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Upload failed. Please try again."); }
    finally { setBusy(false); onBusy(false); }
  }
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Optional at this stage. Add an ID copy, recent bank or M-Pesa statement, or business certificate. Your lender may request specific documents later. PDF or photos, up to 10 MB each; maximum 5 files.</p>
    <label className="block max-w-sm text-sm font-semibold" htmlFor="document-kind">Document type</label>
    <select id="document-kind" value={kind} onChange={(e) => setKind(e.target.value as LoanDocument["kind"])} disabled={busy} className="h-12 w-full max-w-sm rounded-md border bg-background px-3 text-base">
      {LOAN_DOCUMENT_TYPES.map((type) => <option key={type} value={type}>{({ identity: "ID copy", statement: "Bank / M-Pesa statement", registration: "Business certificate", other: "Other supporting document" })[type]}</option>)}
    </select>
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" type="button" className="h-12" onClick={() => fileInput.current?.click()} disabled={busy || documents.length >= 5}><FileUp /> Add file / photo</Button>
      <Button variant="outline" type="button" className="h-12" onClick={() => cameraInput.current?.click()} disabled={busy || documents.length >= 5}><Camera /> Take photo</Button>
      {busy ? <span role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</span> : null}
    </div>
    <input ref={fileInput} type="file" aria-label="Upload supporting document" className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    <input ref={cameraInput} type="file" aria-label="Take supporting document photo" className="sr-only" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    {documents.map((doc) => <div key={doc.path} className="flex items-center gap-3 rounded-md border p-3">
      {previews[doc.path] ? <img src={previews[doc.path]} alt={`${doc.name} preview`} className="h-16 w-16 shrink-0 rounded-md object-cover" /> : <FileUp className="h-6 w-6 shrink-0 text-primary" />}
      <div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{doc.name}</p><p className="text-xs text-muted-foreground">{doc.kind === "statement" ? "Bank / M-Pesa statement" : doc.kind === "identity" ? "ID copy" : doc.kind === "registration" ? "Business certificate" : "Supporting document"}</p></div>
      <Button variant="ghost" size="icon" type="button" aria-label={`Remove ${doc.name}`} title="Remove document" disabled={busy} onClick={() => onChange(documents.filter((item) => item.path !== doc.path))}><Trash2 /></Button>
    </div>)}
  </div>;
}
