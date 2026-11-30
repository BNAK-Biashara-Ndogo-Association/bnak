import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import logo from "@/assets/bnak-logo.png.asset.json";

/** Printed signatories; leave a name empty to show the title on a signature line only. */
export const CERTIFICATE_SIGNATORIES = [
  { title: "Chairperson", name: "Marcos Mwangi" },
  { title: "Secretary", name: "Serah Muthoni" },
] as const;

export type CertificateInput = {
  holderName: string;
  packageName: string;
  feeKes: number;
  number: string;
  country: string;
  scheme: "Kenya Membership" | "EAC Support Package";
  businessName?: string;
};

const BLUE = rgb(0.0, 0.26, 0.6);
const RED = rgb(0.8, 0.1, 0.15);
const GREEN = rgb(0.0, 0.55, 0.27);
const INK = rgb(0.12, 0.12, 0.14);

export async function createMembershipCertificate(input: CertificateInput): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]); // A4 landscape
  const { width, height } = page.getSize();
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 18, y: 18, width: width - 36, height: height - 36, borderColor: BLUE, borderWidth: 6 });
  page.drawRectangle({ x: 30, y: 30, width: width - 60, height: height - 60, borderColor: GREEN, borderWidth: 1.5 });
  page.drawRectangle({ x: 36, y: 36, width: width - 72, height: height - 72, borderColor: RED, borderWidth: 0.8 });

  const center = (text: string, y: number, font: typeof sans, size: number, color = INK) =>
    page.drawText(text, { x: (width - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color });

  try {
    const bytes = new Uint8Array(await (await fetch(logo.url)).arrayBuffer());
    const img = await pdf.embedPng(bytes);
    const h = 62; const w = (img.width / img.height) * h;
    page.drawImage(img, { x: (width - w) / 2, y: height - 120, width: w, height: h });
  } catch { /* logo is decorative; certificate still valid */ }

  center("BIASHARA NDOGO ASSOCIATION OF KENYA", height - 145, sansBold, 13, BLUE);
  center("CERTIFICATE OF MEMBERSHIP", height - 190, serif, 34, BLUE);
  center("This is to certify that", height - 225, serifItalic, 15);
  center(input.holderName.toUpperCase(), height - 262, serif, 28, INK);
  if (input.businessName) center(`of ${input.businessName}`, height - 284, serifItalic, 14);
  center(`is a registered member of BNAK under the ${input.scheme}`, height - 310, sans, 13);
  center(`${input.packageName} Package  ·  KSh ${input.feeKes.toLocaleString("en-KE")}  ·  ${input.country}`, height - 336, sansBold, 15, GREEN);
  center(`Certificate No. ${input.number}   ·   Issued ${new Intl.DateTimeFormat("en-KE", { dateStyle: "long" }).format(new Date())}`, height - 362, sans, 11);

  const lineY = 112;
  CERTIFICATE_SIGNATORIES.forEach((s, i) => {
    const cx = i === 0 ? width * 0.27 : width * 0.73;
    if (s.name) page.drawText(s.name, { x: cx - serifItalic.widthOfTextAtSize(s.name, 20) / 2, y: lineY + 8, size: 20, font: serifItalic, color: BLUE });
    page.drawLine({ start: { x: cx - 110, y: lineY }, end: { x: cx + 110, y: lineY }, thickness: 1, color: INK });
    const t = s.title.toUpperCase();
    page.drawText(t, { x: cx - sansBold.widthOfTextAtSize(t, 11) / 2, y: lineY - 18, size: 11, font: sansBold, color: INK });
  });
  center("Empowering SMEs  ·  biasharandogo.com", 50, sans, 9, RED);

  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}

export function downloadCertificate(blob: Blob, number: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `BNAK-certificate-${number}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
