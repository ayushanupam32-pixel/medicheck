"use client";

// The live proof on the story page: the visitor's own browser reads a demo strip with the same
// code as the scan page. After the first run everything it needs is in memory, so it also works
// with the internet switched off, which is the simplest proof that no photo is sent anywhere.

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, Loader2, WifiOff } from "lucide-react";
import type { Stage, StripReading } from "@/lib/ai/ocr";

export type TrustText = {
  button: string;
  again: string;
  offlineTry: string;
  offlineDone: string;
  zero: string;
  error: string;
  readIn: string;
  photoAlt: string;
  stages: Record<Exclude<Stage, "done">, string>;
  fields: { brand: string; batchNo: string; mrp: string; expDate: string };
};

const listen = (change: () => void) => {
  addEventListener("online", change);
  addEventListener("offline", change);
  return () => {
    removeEventListener("online", change);
    removeEventListener("offline", change);
  };
};

export function TrustDemo({ t }: { t: TrustText }) {
  const photos = useRef<[Blob, Blob] | null>(null);
  const [step, setStep] = useState<Stage | "idle" | "error">("idle");
  const [reading, setReading] = useState<StripReading | null>(null);
  const [readOffline, setReadOffline] = useState(false);
  const offline = useSyncExternalStore(
    listen,
    () => !navigator.onLine,
    () => false,
  );
  const busy = step !== "idle" && step !== "done" && step !== "error";

  async function run() {
    setStep("loading-model");
    try {
      photos.current ??= (await Promise.all(
        ["front", "back"].map(async (side) => {
          const res = await fetch(`/demo/telmikind-${side}.jpg`);
          if (!res.ok) throw new Error(String(res.status));
          return res.blob();
        }),
      )) as [Blob, Blob];
      const { readStrip } = await import("@/lib/ai/ocr");
      setReading(await readStrip(...photos.current, setStep));
      setReadOffline(!navigator.onLine);
      setStep("done");
    } catch {
      setStep("error");
    }
  }

  const f = reading?.fields;
  const rows = f && [
    [t.fields.brand, f.brand?.value],
    [t.fields.batchNo, f.batchNo?.value],
    [t.fields.mrp, f.mrp?.value],
    [t.fields.expDate, f.expDate?.value],
  ];

  return (
    <div className="trust-demo">
      <div className="trust-photo">
        {/* eslint-disable-next-line @next/next/no-img-element -- the exact file the reader gets */}
        <img
          src="/demo/telmikind-front.jpg"
          alt={t.photoAlt}
          width={1400}
          height={800}
          loading="lazy"
        />
        {busy && <span aria-hidden="true" className="trust-line scan-line" />}
      </div>
      <div className="trust-panel">
        <p className="trust-zero">
          <span className="story-number">0</span>
          <span>{t.zero}</span>
        </p>
        <div aria-live="polite" className="trust-live">
          {busy && (
            <p className="trust-stage">
              <Loader2
                aria-hidden="true"
                className="size-5 animate-spin motion-reduce:animate-none"
              />
              {t.stages[step as Exclude<Stage, "done">]}
            </p>
          )}
          {step === "error" && <p>{t.error}</p>}
          {step === "done" && rows && (
            <>
              <dl>
                {rows.map(([label, value]) => (
                  <div key={label as string}>
                    <dt>{label as string}</dt>
                    <dd>{value ? String(value) : "–"}</dd>
                  </div>
                ))}
              </dl>
              <p className="trust-stage">
                <Check aria-hidden="true" className="size-5" />
                {t.readIn.replace("{seconds}", (reading.millis / 1000).toFixed(1))}
              </p>
              <p className="trust-offline">
                <WifiOff aria-hidden="true" className="size-5 shrink-0" />
                {readOffline && offline ? t.offlineDone : t.offlineTry}
              </p>
            </>
          )}
        </div>
        <button type="button" className="story-button" onClick={run} disabled={busy}>
          {reading ? t.again : t.button}
        </button>
      </div>
    </div>
  );
}
