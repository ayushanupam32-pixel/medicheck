// The three phone screens beside the steps: small, true-to-life copies of the real app's screens,
// with its own words (from the scan and checks dictionaries) and the demo strip's real values.
// Each is one image to a screen reader, described by `label`.

import { Camera, Check, CheckCircle2, Pill, ShieldCheck } from "lucide-react";
import Image from "next/image";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { RollingNumber } from "./rolling-number";

type Scan = Dictionary["scan"];
type Checks = Dictionary["checks"];

function Phone({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="img" aria-label={label} className="phone">
      <div aria-hidden="true" className="phone-screen">
        <div className="phone-bar">
          <span className="phone-logo">
            <Pill className="size-3.5" />
          </span>
          Medicheck
        </div>
        <div className="phone-body">{children}</div>
      </div>
    </div>
  );
}

export function PhotoMock({ label, t }: { label: string; t: Scan }) {
  return (
    <Phone label={label}>
      <div className="mock-tabs">
        <span data-current="">{t.frontPhoto}</span>
        <span>{t.backPhoto}</span>
        <span>{t.stampPhoto}</span>
      </div>
      <div className="mock-photo">
        <Image src="/demo/telmikind-front.jpg" alt="" width={560} height={320} sizes="16rem" />
        <i />
        <i />
        <i />
        <i />
      </div>
      <span className="mock-button">
        <Camera className="size-4" />
        {t.takePhoto}
      </span>
      <span className="mock-button quiet">{t.choosePhoto}</span>
    </Phone>
  );
}

export function ReadMock({ label, t }: { label: string; t: Scan }) {
  return (
    <Phone label={label}>
      <strong className="mock-title">{t.groupRead}</strong>
      {[
        [t.brand, "TELMIKIND 40"],
        [t.ingredients, "Telmisartan 40 mg"],
        [t.batchNo, "DM2506"],
        [t.mrp, "38.59"],
      ].map(([name, value]) => (
        <span key={name} className="mock-field">
          <small>{name}</small>
          <span>
            {value}
            <Check className="size-4" />
          </span>
        </span>
      ))}
      <span className="mock-button">
        <ShieldCheck className="size-4" />
        {t.lookUp}
      </span>
    </Phone>
  );
}

export function ResultMock({
  label,
  t,
  amount,
  amountLabel,
}: {
  label: string;
  t: Checks;
  amount: string;
  amountLabel: string;
}) {
  return (
    <Phone label={label}>
      <div className="mock-verdict">
        <strong>
          <CheckCircle2 className="size-6" />
          {t.vClear}
        </strong>
        <small>{t.vClearBody}</small>
      </div>
      <div className="mock-saving">
        <RollingNumber text={amount} className="story-number" />
        <small>{amountLabel}</small>
      </div>
      {[t.batchTitle, t.priceTitle, t.bannedTitle].map((name) => (
        <span key={name} className="mock-check">
          {name}
          <CheckCircle2 className="size-4" />
        </span>
      ))}
    </Phone>
  );
}
