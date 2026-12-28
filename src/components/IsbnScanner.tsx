import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toIsbn13 } from "@/lib/books";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;
// Lecteur de secours pour les navigateurs sans lecteur de code-barres intégré (iPhone notamment)
const ZXING = "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

/** Ouvre la caméra arrière et appelle onIsbn dès qu'un ISBN valide est lu. */
export function IsbnScanner({
  onIsbn,
  onClose,
}: {
  onIsbn: (isbn: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onIsbn);
  done.current = onIsbn;
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let controls: { stop: () => void } | null = null;
    const found = (raw: string) => {
      const isbn = toIsbn13(raw);
      if (!isbn || stop) return;
      stop = true;
      navigator.vibrate?.(80);
      done.current(isbn);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });
        const v = video.current;
        if (stop || !v) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        v.srcObject = stream;
        await v.play();
        const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
        if (Native) {
          const d = new Native({ formats: ["ean_13"] });
          while (!stop) {
            (await d.detect(v).catch(() => [])).forEach((c) => found(c.rawValue));
            await new Promise((r) => setTimeout(r, 200));
          }
        } else {
          const z = await import(/* @vite-ignore */ ZXING);
          if (stop) return;
          controls = await new z.BrowserMultiFormatOneDReader().decodeFromStream(
            stream,
            v,
            (r: { getText: () => string } | undefined) => r && found(r.getText()),
          );
          if (stop) controls?.stop();
        }
      } catch (e) {
        setError(
          (e as Error).name === "NotAllowedError"
            ? "Autorise la caméra dans ton navigateur, puis réessaie."
            : "Caméra indisponible. Tape l'ISBN à la main.",
        );
      }
    })();
    return () => {
      stop = true;
      controls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="space-y-2">
      {error ? (
        <p role="alert" className="rounded-2xl bg-muted p-4 text-sm">
          {error}
        </p>
      ) : (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={video} playsInline muted className="h-56 w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-white/80" />
        </div>
      )}
      <Button variant="secondary" className="w-full" onClick={onClose}>
        Fermer la caméra
      </Button>
    </div>
  );
}
