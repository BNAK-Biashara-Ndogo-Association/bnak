import { useEffect, useState } from "react";
import { CheckCircle2, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import bnakLogo from "@/assets/bnak-logo.png";
import { Button } from "@/components/ui/button";
import { downloadBuyBnakBlob } from "@/lib/buy-bnak-poster";

const filename = "bnak-membership-congratulations.png";

async function createShareCard(packageName: string) {
  const logo = new Image();
  logo.src = bnakLogo;
  await logo.decode();

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser could not prepare a share image.");

  context.fillStyle = "#dceefd";
  context.fillRect(0, 0, 1080, 1080);
  const blue = context.createLinearGradient(56, 56, 1024, 1024);
  blue.addColorStop(0, "#0866a8");
  blue.addColorStop(1, "#063864");
  context.fillStyle = blue;
  context.beginPath();
  context.roundRect(56, 56, 968, 968, 48);
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.roundRect(308, 124, 464, 184, 24);
  context.fill();
  const logoWidth = 380;
  context.drawImage(
    logo,
    (1080 - logoWidth) / 2,
    156,
    logoWidth,
    (logoWidth * logo.naturalHeight) / logo.naturalWidth,
  );

  context.textAlign = "center";
  context.fillStyle = "#ffffff";
  context.font = "bold 88px Georgia, serif";
  context.fillText("Congratulations!", 540, 488, 860);
  context.fillStyle = "#e0f2ff";
  context.font = "40px sans-serif";
  context.fillText("Welcome to BNAK", 540, 570);

  context.fillStyle = "#dceefd";
  context.beginPath();
  context.roundRect(150, 646, 780, 168, 28);
  context.fill();
  context.fillStyle = "#063864";
  context.font = "28px sans-serif";
  context.fillText("MEMBERSHIP PACKAGE", 540, 708);
  context.font = "bold 54px sans-serif";
  context.fillText(packageName, 540, 773, 700);

  context.fillStyle = "#e0f2ff";
  context.font = "32px sans-serif";
  context.fillText("Biashara Ndogo Association of Kenya", 540, 922, 860);

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("The share image could not be exported."));
      else resolve(new File([blob], filename, { type: "image/png" }));
    }, "image/png");
  });
}

export function MembershipCongratulations({ packageName }: { packageName: string }) {
  const [image, setImage] = useState<{ packageName: string; file: File } | null>(null);
  const [sharing, setSharing] = useState(false);
  const file = image?.packageName === packageName ? image.file : null;

  useEffect(() => {
    let current = true;
    void createShareCard(packageName)
      .then((file) => {
        if (current) setImage({ packageName, file });
      })
      .catch(() => {
        /* Text sharing is available if image export fails. */
      });
    return () => {
      current = false;
    };
  }, [packageName]);

  async function share() {
    setSharing(true);
    const url = new URL("/join", window.location.origin).href;
    const text = `Celebrating an active ${packageName} membership with Biashara Ndogo Association of Kenya (BNAK)!`;
    try {
      if (navigator.share && file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Welcome to BNAK", text });
      } else if (navigator.share) {
        await navigator.share({ title: "Welcome to BNAK", text, url });
      } else if (file) {
        downloadBuyBnakBlob(file, filename);
        toast.success("Card downloaded. Upload it to your social media post.");
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        toast.success("Announcement copied.");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        toast.error("Sharing failed. Please try again or download the card.");
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="rounded-2xl border-2 border-brand-green bg-brand-green/10 p-5 text-center shadow-sm md:p-7">
      <CheckCircle2 className="mx-auto h-12 w-12 text-brand-green" aria-hidden="true" />
      <h2 className="mt-4 font-display text-2xl font-extrabold text-primary md:text-3xl">
        Congratulations and welcome to BNAK!
      </h2>
      <p className="mt-2 text-muted-foreground">Your membership is now active.</p>
      <dl className="mt-4">
        <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Membership package
        </dt>
        <dd className="mt-1 text-xl font-extrabold text-primary">{packageName}</dd>
      </dl>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Button type="button" disabled={sharing} onClick={() => void share()}>
          <Share2 /> Share card
        </Button>
        {file && (
          <Button
            type="button"
            variant="outline"
            onClick={() => downloadBuyBnakBlob(file, filename)}
          >
            <Download /> Download image
          </Button>
        )}
      </div>
    </div>
  );
}
