"use client";

// The answer for one brand: its ingredients, the cheapest exact Jan Aushadhi generic and the
// savings. Used after typing a name (search-client.tsx) and after scanning (scan-client.tsx).

import { useEffect, useId, useState } from "react";
import NumberFlow from "@number-flow/react";
import { AlertTriangle, CheckCircle2, CircleHelp, PiggyBank } from "lucide-react";
import { inputClass, panelClass, Skeleton, sourceLinkClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import type { Ingredient } from "@/lib/ai/extract";
import { compositionDiffers } from "@/lib/ai/rerank";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { BrandCandidate, GenericResponse } from "@/lib/match";
import { computeSavings, formatRupees } from "@/lib/savings";

type T = Dictionary["search"];

export const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

export function formatIngredient(i: { salt: string; value: number; unit: string }) {
  return `${i.salt} ${Number(i.value)} ${i.unit}`;
}

/** A brand the user can choose: name, maker and ingredients on one big button. */
export function BrandButton({
  t,
  brand,
  onChoose,
  extra,
}: {
  t: T;
  brand: BrandCandidate;
  onChoose: () => void;
  extra?: string;
}) {
  return (
    <button
      type="button"
      onClick={onChoose}
      className="flex min-h-12 w-full flex-col items-start gap-1 rounded-2xl border border-border bg-card p-4 text-left shadow-soft transition-[border-color,background-color,scale] hover:border-brand/60 hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.99] motion-reduce:transition-none"
    >
      <span className="text-lg font-semibold">{brand.name}</span>
      {brand.manufacturer && (
        <span className="text-base text-muted-foreground">{brand.manufacturer}</span>
      )}
      {brand.ingredients.length > 0 && (
        <span className="text-base">
          {t.contains}: {brand.ingredients.map(formatIngredient).join(" + ")}
        </span>
      )}
      {extra && <span className="text-sm text-muted-foreground">{extra}</span>}
    </button>
  );
}

/** The MRP and count the user already gave (scanned or typed), so they are not asked again. */
type StripPrice = { mrp: number | null; packSize: number | null };

/**
 * Loads a brand's exact generics and shows the answer.
 * `stripIngredients`: what the user confirmed from the strip (scan only). If it disagrees with
 * the brand's record, no generic is shown: the strip, not the database, is what they take.
 */
export function BrandResult({
  t,
  locale,
  brandId,
  stripIngredients,
  strip,
  title,
}: {
  t: T;
  /** The block's heading, e.g. "Cheaper generic". */
  title: string;
  locale: string;
  brandId: number;
  stripIngredients?: Ingredient[];
  strip?: StripPrice;
}) {
  const [state, setState] = useState<
    | { step: "loading"; brandId: number }
    | {
        step: "result";
        brandId: number;
        data: GenericResponse;
        confirmed: boolean | null;
        /** The strip's confirmed ingredients disagree with this brand's record. */
        differs: boolean;
      }
    | { step: "error"; brandId: number }
  >({ step: "loading", brandId });
  // A different brand chosen: start loading again (state is per brand).
  const current = state.brandId === brandId ? state : { step: "loading" as const, brandId };

  // Compared by value: a new array with the same ingredients must not reload.
  const stripKey = JSON.stringify(stripIngredients ?? []);

  useEffect(() => {
    let cancelled = false;
    const strip = JSON.parse(stripKey) as Ingredient[];
    fetch(`/api/match?brand=${brandId}`)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<GenericResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        const differs = strip.length ? compositionDiffers(strip, data.brand.ingredients) : false;
        // A 1-ingredient composition is known complete; otherwise the user must confirm it.
        const confirmed = differs ? false : data.brand.compositionComplete ? true : null;
        setState({ step: "result", brandId, data, confirmed, differs });
      })
      .catch(() => !cancelled && setState({ step: "error", brandId }));
    return () => {
      cancelled = true;
    };
  }, [brandId, stripKey]);

  if (current.step === "loading") {
    // A placeholder the shape of the answer, so the page doesn't jump when it arrives.
    return (
      <div role="status" className={panelClass("flex flex-col gap-3 p-5")}>
        <span className="sr-only">{t.loading}</span>
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }
  if (current.step === "error") return <Notice kind="unknown">{t.error}</Notice>;
  return (
    <Result
      t={t}
      locale={locale}
      data={current.data}
      confirmed={current.confirmed}
      differs={current.differs}
      strip={strip}
      title={title}
      onConfirm={(confirmed) => setState({ ...current, confirmed })}
    />
  );
}

function Result({
  t,
  locale,
  data,
  confirmed,
  differs = false,
  strip,
  title,
  onConfirm,
}: {
  t: T;
  locale: string;
  data: GenericResponse;
  confirmed: boolean | null;
  differs?: boolean;
  strip?: StripPrice;
  title: string;
  onConfirm: (confirmed: boolean) => void;
}) {
  const { brand, generics } = data;
  const ingredientList = (
    <ul className="list-inside list-disc text-base text-muted-foreground">
      {brand.ingredients.map((i) => (
        <li key={i.salt}>{formatIngredient(i)}</li>
      ))}
    </ul>
  );

  // Step 1: the dataset may have cut a 2-ingredient list short, so ask before answering.
  if (confirmed === null) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl border-2 border-status-warn bg-card p-5 shadow-soft">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <CircleHelp aria-hidden="true" className="size-6 text-status-warn" />
          {t.confirmTitle}
        </h2>
        <p className="text-base">
          <strong>{brand.name}</strong>
        </p>
        <p className="text-base">{t.confirmBody}</p>
        {ingredientList}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onConfirm(true)}>{t.confirmYes}</Button>
          <Button variant="outline" onClick={() => onConfirm(false)}>
            {t.confirmNo}
          </Button>
        </div>
      </section>
    );
  }

  if (confirmed === false) {
    return <Notice kind="unknown">{differs ? t.stripDiffers : t.notConfirmed}</Notice>;
  }

  return (
    <section className="flex flex-col gap-4 motion-safe:animate-in motion-safe:slide-in-from-bottom-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="text-lg font-medium">{brand.name}</p>
        {ingredientList}
      </div>

      {generics.length === 0 ? (
        <Notice kind="na">{t.noGeneric}</Notice>
      ) : (
        <GenericCard t={t} locale={locale} data={data} strip={strip} />
      )}

      <p className="flex gap-2 rounded-xl bg-muted p-4 text-base font-medium">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        {t.askPharmacist}
      </p>
      <p className="text-sm text-muted-foreground">
        {t.source}:{" "}
        <a href={data.source.url} target="_blank" rel="noreferrer" className={sourceLinkClass}>
          {data.source.name}
        </a>
        {data.source.updatedOn &&
          ` · ${t.updated}: ${new Date(data.source.updatedOn).toLocaleDateString(`${locale}-IN`)}`}
      </p>
    </section>
  );
}

function GenericCard({
  t,
  locale,
  data,
  strip,
}: {
  t: T;
  locale: string;
  data: GenericResponse;
  strip?: StripPrice;
}) {
  const { brand } = data;
  const generic = data.generics[0]; // cheapest exact match
  // In this order: what the user types here, what they already gave for this strip, and last the
  // 2022 dataset (then a note asks them to correct it). A strip's count is a number of tablets or
  // capsules, so it is not used for a pack sold by volume or weight.
  const [typedMrp, setMrp] = useState<string | null>(null);
  const [typedSize, setSize] = useState<string | null>(null);
  const knownMrp = strip?.mrp ?? null;
  const knownSize = brand.packUnit === "unit" ? (strip?.packSize ?? null) : null;
  const text = (x: number | null | undefined) => (x ? String(x) : "");
  const mrp = typedMrp ?? text(knownMrp ?? brand.mrp2022);
  const size = typedSize ?? text(knownSize ?? brand.packSize);
  const mrpFrom2022 = typedMrp === null && knownMrp === null && !!brand.mrp2022;
  const sizeFrom2022 = typedSize === null && knownSize === null && !!brand.packSize;
  const [doses, setDoses] = useState("1");
  const ids = { mrp: useId(), size: useId(), doses: useId(), hint: useId() };

  const savings = computeSavings(
    { mrp: Number(mrp), size: Number(size), unit: brand.packUnit ?? "" },
    { mrp: generic.mrp, size: generic.packSize ?? Number.NaN, unit: generic.packUnit ?? "" },
    Number(doses),
  );
  const rupees = (amount: number) => formatRupees(amount, `${locale}-IN`);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-soft sm:p-6">
      <p className="flex items-start gap-2 text-base">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-ok" />
        {t.genericFound}
      </p>
      <div>
        <p className="text-lg font-semibold">{generic.name}</p>
        <p className="tabular text-base">
          {rupees(generic.mrp)}, {fill(t.packOf, { size: generic.unitSize ?? "" })}
        </p>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-xl bg-muted p-4">
        <legend className="float-left mb-3 w-full text-base font-semibold">{t.yourStrip}</legend>
        <div className="clear-both grid grid-cols-1 gap-3 sm:grid-cols-3">
          <NumberField
            id={ids.mrp}
            label={t.mrpLabel}
            value={mrp}
            onChange={setMrp}
            describedBy={mrpFrom2022 ? ids.hint : undefined}
          />
          <NumberField id={ids.size} label={t.sizeLabel} value={size} onChange={setSize} />
          {brand.packUnit === "unit" && (
            <NumberField id={ids.doses} label={t.dosesLabel} value={doses} onChange={setDoses} />
          )}
        </div>
        {(mrpFrom2022 || sizeFrom2022) && (
          <p id={ids.hint} className="text-sm text-muted-foreground">
            {mrpFrom2022 ? t.mrp2022Hint : t.size2022Hint}
          </p>
        )}
      </fieldset>

      {!savings ? (
        <p className="text-base">{t.cannotCompare}</p>
      ) : savings.perUnit <= 0 ? (
        <p className="text-base font-medium">{t.notCheaper}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-2xl font-bold text-status-ok">
            <PiggyBank aria-hidden="true" className="size-7 shrink-0" />
            <SavingText
              template={savings.perMonth !== null ? t.saveMonth : t.savePack}
              amount={savings.perMonth ?? savings.perPack}
              locale={locale}
            />
          </p>
          {savings.perMonth !== null && (
            <p className="text-base">
              {fill(t.savePack, { amount: rupees(savings.perPack) })}
              <br />
              {fill(t.perUnit, {
                brand: rupees(savings.brandPerUnit),
                generic: rupees(savings.genericPerUnit),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function NumberField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-base font-medium">
        {props.label}
      </label>
      <input
        id={props.id}
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={props.value}
        aria-describedby={props.describedBy}
        onChange={(e) => props.onChange(e.target.value)}
        className={inputClass({ className: "tabular" })}
      />
    </div>
  );
}

// Coloured box that never relies on colour alone: it always has an icon and words.
export function Notice({ kind, children }: { kind: "unknown" | "na"; children: React.ReactNode }) {
  return (
    <p
      className={`flex gap-3 rounded-2xl border-2 p-4 text-base ${
        kind === "unknown" ? "border-status-warn bg-status-warn-tint" : "border-status-na bg-card"
      }`}
    >
      <CircleHelp
        aria-hidden="true"
        className={`mt-0.5 size-5 shrink-0 ${kind === "unknown" ? "text-status-warn" : "text-status-na"}`}
      />
      {children}
    </p>
  );
}

/**
 * "Save ₹209 a month" with the amount rolling to its new value as the user edits the MRP
 * (Skiper UI skiper37 "Animated number", which uses Number Flow; free tier, credited in the
 * footer). Number Flow formats in the user's language and skips the roll with reduced motion.
 * The sentence is split around {amount} so the words stay translatable.
 */
function SavingText({
  template,
  amount,
  locale,
}: {
  template: string;
  amount: number;
  locale: string;
}) {
  const [before, after = ""] = template.split("{amount}");
  // Same rounding as formatRupees: whole rupees from ₹100, paise below.
  const digits = Math.abs(amount) >= 100 ? 0 : 2;
  return (
    <>
      {/* Screen readers get the plain sentence; the animated digits are for the eyes only. */}
      <span className="sr-only">
        {fill(template, { amount: formatRupees(amount, `${locale}-IN`) })}
      </span>
      <span aria-hidden="true" className="tabular">
        {before}
        <NumberFlow
          value={amount}
          locales={`${locale}-IN`}
          format={{
            style: "currency",
            currency: "INR",
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
          }}
        />
        {after}
      </span>
    </>
  );
}
