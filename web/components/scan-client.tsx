"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ImageUp,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandButton, BrandResult, fill, Notice } from "@/components/generic-result";
import { ResultCard, type ResultCardInput } from "@/components/result-card";
import { StripArt, type StripSide } from "@/components/strip-art";
import { Button, buttonVariants } from "@/components/ui/button";
import { inputClass, panelClass } from "@/components/ui/field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { extractIngredients, type ExtractedFields, type Ingredient } from "@/lib/ai/extract";
import { brandGuesses, type FieldKey } from "@/lib/ai/merge";
import { buildMatchInput, type Features } from "@/lib/ai/rerank";
import type { Stage, StripReading } from "@/lib/ai/ocr";
import type { BrandCandidate, ScanMatchResponse, ScanOption } from "@/lib/match";

type T = Dictionary["scan"];
type TSearch = Dictionary["search"];
type TChecks = Dictionary["checks"];
/** What the result card needs besides the chosen brand. */
type StripFacts = Omit<ResultCardInput, "brandId">;
type Step =
  | { name: "photos" }
  | { name: "reading"; stage: Stage }
  | { name: "confirm"; reading: StripReading }
  | { name: "error" };

/** Confidence below which a field is marked "Please check" on the confirm screen. */
const CHECK_BELOW = 0.6;

/**
 * When the screen changes (the next photo, an error), move keyboard focus to the new screen's
 * heading: a screen reader reads it out, and Tab continues from there instead of from the top of
 * the page. Never on the first screen, so loading the page doesn't jump.
 */
function useFocusOnChange<E extends HTMLElement>(screen: string) {
  const ref = useRef<E>(null);
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    ref.current?.focus();
  }, [screen]);
  return ref;
}

/** Picks a photo from the camera (capture) or the gallery, and shows a preview. */
/** A picture chosen from the camera or the gallery, as something an <img> can show. */
function usePreview(photo: Blob | null) {
  const url = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  // Free the preview's memory when the photo changes or the page is left.
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

/** The photo (or the drawing of the side to photograph) and the two ways to add one. */
function PhotoPicker({
  t,
  side,
  photo,
  onPhoto,
  primary,
}: {
  t: T;
  side: StripSide;
  photo: Blob | null;
  onPhoto: (photo: Blob) => void;
  /** Whether taking this photo is the main thing to do now. */
  primary: boolean;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const preview = usePreview(photo);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPhoto(file);
    e.target.value = ""; // allow picking the same file again
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-48 w-full items-center justify-center overflow-hidden rounded-xl bg-stage sm:h-64">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob: preview, not an asset
          <img src={preview} alt="" className="size-full object-contain" />
        ) : (
          <StripArt side={side} />
        )}
      </div>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={pick}
      />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={pick} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          size="xl"
          variant={primary ? "default" : "outline"}
          onClick={() => camera.current?.click()}
        >
          <Camera aria-hidden="true" />
          {photo ? t.retake : t.takePhoto}
        </Button>
        <Button size="xl" variant="outline" onClick={() => gallery.current?.click()}>
          <ImageUp aria-hidden="true" />
          {t.choosePhoto}
        </Button>
      </div>
    </div>
  );
}

/** One of the three photos, as a small tab: shows the photo once it is taken. */
function PhotoTab({
  label,
  photo,
  current,
  onSelect,
}: {
  label: string;
  photo: Blob | null;
  current: boolean;
  onSelect: () => void;
}) {
  const preview = usePreview(photo);
  return (
    <button
      type="button"
      aria-current={current ? "step" : undefined}
      onClick={onSelect}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-border bg-card px-2 py-1.5 text-base font-medium transition-colors hover:border-brand focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none aria-[current=step]:border-brand aria-[current=step]:bg-accent aria-[current=step]:text-accent-foreground motion-reduce:transition-none"
    >
      {preview && (
        <span className="relative size-9 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: preview */}
          <img src={preview} alt="" className="size-full rounded-md object-cover" />
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
          </span>
        </span>
      )}
      {label}
    </button>
  );
}

/** While reading: the user's own photo with a line of light passing over it. */
function ReadingPicture({ photo }: { photo: Blob | null }) {
  const preview = usePreview(photo);
  return (
    <div
      aria-hidden="true"
      className="relative flex h-44 items-center justify-center overflow-hidden rounded-xl bg-stage sm:h-56"
    >
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob: preview
        <img src={preview} alt="" className="size-full object-contain" />
      ) : (
        <StripArt side="front" />
      )}
      <span className="scan-line absolute inset-x-6 top-1/2 h-1 rounded-full bg-brand shadow-[0_-14px_22px_4px_color-mix(in_oklch,var(--brand)_35%,transparent)]" />
    </div>
  );
}

export function ScanClient({
  t,
  tSearch,
  tChecks,
  disclaimer,
  locale,
}: {
  t: T;
  tSearch: TSearch;
  tChecks: TChecks;
  disclaimer: string;
  locale: string;
}) {
  const [step, setStep] = useState<Step>({ name: "photos" });
  // The three photos live on one screen; `side` is the one being taken now.
  const [side, setSide] = useState<StripSide>("front");
  const screenHeading = useFocusOnChange<HTMLHeadingElement>(`${step.name}-${side}`);
  const [photos, setPhotos] = useState<Record<StripSide, Blob | null>>({
    front: null,
    back: null,
    stamp: null,
  });

  /** Keep the photo and go on to the next one that is missing: no "Next" to press. */
  function addPhoto(photo: Blob) {
    const taken = { ...photos, [side]: photo };
    setPhotos(taken);
    setSide((["front", "back", "stamp"] as const).find((s) => !taken[s]) ?? side);
  }

  // The reading screen is much shorter than the photo screens: bring its top into view, or a phone
  // left scrolled down would show only the footer.
  const top = useRef<HTMLDivElement>(null);
  const startReading = () => {
    setStep({ name: "reading", stage: "loading-model" });
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  };

  async function read() {
    const { front, back, stamp } = photos;
    if (!front) return;
    startReading();
    try {
      // Loaded only now, so people who never scan don't download the OCR code.
      const { readStrip } = await import("@/lib/ai/ocr");
      const reading = await readStrip(
        front,
        back,
        (stage) => setStep({ name: "reading", stage }),
        stamp,
      );
      setStep({ name: "confirm", reading });
    } catch {
      setStep({ name: "error" });
    }
  }

  // Demo mode: the same reader, on sample photos shipped with the site (public/demo, made by
  // eval/make_demo_images.py). Lets the app be demonstrated without depending on the light in the
  // exam hall. Two strips: a blood-pressure medicine with a cheaper generic, and a strip whose
  // batch is in a real CDSCO quality alert.
  async function readDemo(name: "telmikind" | "omee") {
    startReading();
    try {
      const [demoFront, demoBack] = await Promise.all(
        [`/demo/${name}-front.jpg`, `/demo/${name}-back.jpg`].map((url) =>
          fetch(url).then((r) => r.blob()),
        ),
      );
      setPhotos({ front: demoFront, back: demoBack, stamp: null });
      const { readStrip } = await import("@/lib/ai/ocr");
      const reading = await readStrip(demoFront, demoBack, (stage) =>
        setStep({ name: "reading", stage }),
      );
      setStep({ name: "confirm", reading });
    } catch {
      setStep({ name: "error" });
    }
  }

  function startOver() {
    setPhotos({ front: null, back: null, stamp: null });
    setSide("front");
    setStep({ name: "photos" });
  }

  const tips = (
    <details className="group rounded-2xl bg-muted px-4 text-base">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
        {t.tipsTitle}
      </summary>
      <ul className="flex list-disc flex-col gap-1 pb-4 pl-7">
        <li>{t.tip1}</li>
        <li>{t.tip2}</li>
        <li>{t.tip3}</li>
      </ul>
    </details>
  );
  const privacy = (
    <p className="flex items-start gap-2 text-base">
      <Lock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" />
      {t.privacyPhoto}
    </p>
  );

  if (step.name === "photos") {
    const page = {
      front: { title: t.stepFront, hint: t.frontHint },
      back: { title: t.stepBack, hint: t.backHint },
      stamp: { title: t.stepStamp, hint: t.stampHint },
    }[side];
    const tabs = [
      ["front", t.frontPhoto],
      ["back", t.backPhoto],
      ["stamp", t.stampPhoto],
    ] as const;
    // Front and back taken: reading is now the main button; the stamp close-up is a bonus.
    const enough = !!photos.front && !!photos.back;
    return (
      <div className="flex flex-col gap-5">
        <div className={panelClass("flex flex-col gap-5 p-4 sm:p-6")}>
          <ol className="grid grid-cols-3 gap-2">
            {tabs.map(([key, label]) => (
              <li key={key}>
                <PhotoTab
                  label={label}
                  photo={photos[key]}
                  current={side === key}
                  onSelect={() => setSide(key)}
                />
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-1">
            <h2
              ref={screenHeading}
              tabIndex={-1}
              className="scroll-mt-24 text-xl font-bold tracking-tight outline-none sm:text-2xl"
            >
              {page.title}
            </h2>
            <p className="text-base text-muted-foreground">{page.hint}</p>
          </div>
          <PhotoPicker
            t={t}
            side={side}
            photo={photos[side]}
            onPhoto={addPhoto}
            primary={!enough}
          />
          <Button
            size="xl"
            variant={enough ? "default" : "outline"}
            disabled={!photos.front}
            onClick={read}
          >
            {t.readNow}
            <ArrowRight aria-hidden="true" />
          </Button>
          {privacy}
        </div>
        {tips}
        <div className={panelClass("flex flex-col gap-3 p-4 sm:p-6")}>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles aria-hidden="true" className="size-5 text-brand" />
            {t.demoTitle}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => readDemo("telmikind")}>
              {t.demoBp}
            </Button>
            <Button variant="outline" onClick={() => readDemo("omee")}>
              {t.demoAlert}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{t.demoNote}</p>
        </div>
      </div>
    );
  }

  if (step.name === "reading") {
    const label = {
      "loading-model": t.loadingModel,
      preparing: t.preparing,
      reading: t.reading,
      "reading-more": t.readingMore,
      done: t.reading,
    }[step.stage];
    // The four stages as a checklist, so a slow phone shows it is still working.
    const stages: Stage[] = ["loading-model", "preparing", "reading", "reading-more"];
    const at = stages.indexOf(step.stage === "done" ? "reading-more" : step.stage);
    const stageLabel = {
      "loading-model": t.loadingModel,
      preparing: t.preparing,
      reading: t.reading,
      "reading-more": t.readingMore,
    } as Record<string, string>;
    return (
      <div ref={top} className={panelClass("flex scroll-mt-24 flex-col gap-5 p-4 sm:p-6")}>
        <ReadingPicture photo={photos.front} />
        <p role="status" className="flex items-center gap-3 text-xl font-semibold">
          <Loader2
            aria-hidden="true"
            className="size-6 animate-spin text-brand motion-reduce:animate-none"
          />
          {label}
        </p>
        <ol aria-hidden="true" className="flex flex-col gap-2">
          {stages.map((stage, i) => (
            <li
              key={stage}
              className={`flex items-center gap-3 text-base ${i <= at ? "text-foreground" : "text-muted-foreground"}`}
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full border ${i < at ? "border-brand bg-primary text-primary-foreground" : i === at ? "border-brand" : "border-border"}`}
              >
                {i < at && <Check className="size-4" />}
              </span>
              {stageLabel[stage]}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (step.name === "error") {
    return (
      <div className="flex flex-col gap-3">
        <h2
          ref={screenHeading}
          tabIndex={-1}
          className="rounded-xl border-2 border-status-warn bg-status-warn-tint p-4 text-base font-normal outline-none"
        >
          {t.error}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button onClick={startOver}>
            <RotateCcw aria-hidden="true" />
            {t.startOver}
          </Button>
          <Link href={`/${locale}/search`} className={buttonVariants({ variant: "outline" })}>
            {t.typeInstead}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <Confirm
      t={t}
      tSearch={tSearch}
      tChecks={tChecks}
      disclaimer={disclaimer}
      locale={locale}
      reading={step.reading}
      onStartOver={startOver}
    />
  );
}

// ------------------------------------------------------------------ confirm screen

const formatIngredients = (list: Ingredient[] | undefined) =>
  (list ?? []).map((i) => `${i.salt} ${i.value} ${i.unit}`).join("\n");

const toMonthYear = (yyyyMm: string | undefined) =>
  yyyyMm ? `${yyyyMm.slice(5, 7)}/${yyyyMm.slice(0, 4)}` : "";

function Confirm({
  t,
  tSearch,
  tChecks,
  disclaimer,
  locale,
  reading,
  onStartOver,
}: {
  t: T;
  tSearch: TSearch;
  tChecks: TChecks;
  disclaimer: string;
  locale: string;
  reading: StripReading;
  onStartOver: () => void;
}) {
  const f: ExtractedFields = reading.fields;
  // The confirm screen replaces the "Reading…" message: take keyboard focus to its heading.
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => confirmHeading.current?.focus(), []);
  // Every value is editable. Corrections are used for this scan only and never stored.
  const [values, setValues] = useState<Record<string, string>>({
    brand: f.brand?.value ?? "",
    ingredients: formatIngredients(f.ingredients?.value),
    mrp: f.mrp ? String(f.mrp.value) : "",
    packSize: f.packSize ? String(f.packSize.value) : "",
    batchNo: f.batchNo?.value ?? "",
    mfgDate: toMonthYear(f.mfgDate?.value),
    expDate: toMonthYear(f.expDate?.value),
  });
  const set = (key: string) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  const rows: { key: FieldKey; label: string; multiline?: boolean; placeholder?: string }[] = [
    { key: "brand", label: t.brand },
    { key: "ingredients", label: t.ingredients, multiline: true, placeholder: t.ingredientsHint },
    { key: "mrp", label: t.mrp },
    { key: "packSize", label: t.packSize },
    { key: "batchNo", label: t.batchNo },
    { key: "mfgDate", label: t.mfgDate, placeholder: t.datePlaceholder },
    { key: "expDate", label: t.expDate, placeholder: t.datePlaceholder },
  ];

  // What needs the user's eyes comes first; what was read clearly can be skimmed. Decided by the
  // reading, not by what is typed, so a box never jumps away while it is being corrected.
  const unsure = (key: FieldKey) => (f[key]?.confidence ?? 0) < CHECK_BELOW;
  const groups = [
    { title: t.groupCheck, rows: rows.filter((r) => unsure(r.key)) },
    { title: t.groupRead, rows: rows.filter((r) => !unsure(r.key)) },
  ].filter((g) => g.rows.length);

  const best = [...reading.back, ...reading.front].sort((a, b) => b.confidence - a.confidence);

  // What the user confirmed, as the matcher's input (lib/ai/rerank.ts).
  const stripIngredients = useMemo(
    () => extractIngredients(values.ingredients)?.value ?? [],
    [values.ingredients],
  );
  // Other name guesses from the photo (the tallest plausible lines), tried by the matcher as well,
  // but only while the name field is as read: a name the user typed is the one to trust.
  const guesses = useMemo(() => brandGuesses(reading.front), [reading.front]);
  const nameAsRead = values.brand.trim() === (f.brand?.value ?? "").trim();
  const matchInput = () =>
    buildMatchInput({
      brand: values.brand,
      ingredients: stripIngredients,
      form: f.form?.value ?? null,
      manufacturer: f.manufacturer?.value ?? null,
      ocrText: [...reading.front, ...reading.back].map((r) => r.text).join("\n"),
    });

  // For the safety checks. A batch number the user typed or corrected counts as certain; one
  // left as read keeps the reader's confidence (low = "Please check" = not looked up).
  // The user can also tick "It matches my strip" under a batch marked "Please check": retyping
  // the same characters would otherwise leave it unsure, and the batch could never be checked.
  const readBatch = f.batchNo?.value ?? "";
  const [batchChecked, setBatchChecked] = useState(false);
  const facts: StripFacts = {
    stripIngredients: stripIngredients.map(({ salt, value, unit }) => ({ salt, value, unit })),
    batchNo: values.batchNo.trim(),
    batchConfidence:
      values.batchNo.trim() && (batchChecked || values.batchNo.trim() !== readBatch)
        ? 1
        : (f.batchNo?.confidence ?? 0),
    names: [values.brand.trim()].filter(Boolean),
    manufacturer: f.manufacturer?.value ?? null,
    // For the fair-price check: the MRP and the count as confirmed ("₹122.98", "15").
    mrp: Number(values.mrp.replace(/[^\d.]/g, "")) || null,
    packSize: Number(values.packSize.replace(/[^\d]/g, "")) || null,
    // "09/2025" on the confirm screen -> "2025-09": it decides the GST margin (12% before the
    // 22.09.2025 cut, 5% after).
    mfgDate: /^(\d{2})\/(\d{4})$/.test(values.mfgDate.trim())
      ? values.mfgDate.trim().replace(/^(\d{2})\/(\d{4})$/, "$2-$1")
      : null,
  };

  const [match, setMatch] = useState<
    | { step: "idle" | "matching" | "error" }
    | { step: "done"; response: ScanMatchResponse; chosen: BrandCandidate | null }
  >({ step: "idle" });

  const startOverButton = (
    <Button size="xl" variant="outline" onClick={onStartOver}>
      <RotateCcw aria-hidden="true" />
      {t.startOver}
    </Button>
  );

  async function findMedicine() {
    setEditing(false);
    setMatch({ step: "matching" });
    try {
      // POST: the medicine details go in the body, not the URL.
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...matchInput(), brandGuesses: nameAsRead ? guesses : [] }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const response = (await res.json()) as ScanMatchResponse;
      setMatch({
        step: "done",
        response,
        chosen: response.status === "match" ? response.brand : null,
      });
    } catch {
      setMatch({ step: "error" });
    }
  }

  const chosen = match.step === "done" ? match.chosen : null;
  // With a result on screen the form folds into one line above it; `editing` opens it again.
  const [editing, setEditing] = useState(false);
  const editRef = useRef<HTMLDetailsElement>(null);
  const edit = () => {
    setEditing(true);
    editRef.current?.scrollIntoView({ block: "start" });
    editRef.current?.querySelector("summary")?.focus({ preventScroll: true });
  };

  const form = (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.title} className={panelClass("flex flex-col gap-4 p-4 sm:p-6")}>
          <h3 className="text-lg font-semibold">{group.title}</h3>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {group.rows.map(({ key, label, multiline, placeholder }) => (
              <ConfirmField
                key={key}
                label={label}
                value={values[key]}
                onChange={set(key)}
                confidence={f[key]?.confidence ?? null}
                multiline={multiline}
                placeholder={placeholder}
                t={t}
              >
                {key === "batchNo" &&
                  values.batchNo.trim() === readBatch &&
                  readBatch &&
                  (f.batchNo?.confidence ?? 0) < CHECK_BELOW && (
                    <label className="flex min-h-12 w-fit cursor-pointer items-center gap-3 text-base">
                      <input
                        type="checkbox"
                        checked={batchChecked}
                        onChange={(e) => setBatchChecked(e.target.checked)}
                        className="size-6 accent-primary"
                      />
                      {t.batchChecked}
                    </label>
                  )}
              </ConfirmField>
            ))}
          </div>
        </section>
      ))}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          size="xl"
          onClick={findMedicine}
          disabled={
            !(values.brand.trim() || (nameAsRead && guesses.length)) || match.step === "matching"
          }
        >
          <ShieldCheck aria-hidden="true" />
          {t.lookUp}
        </Button>
        {!chosen && startOverButton}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {chosen ? (
        <details
          ref={editRef}
          open={editing}
          onToggle={(e) => setEditing(e.currentTarget.open)}
          className="group scroll-mt-20"
        >
          <summary
            className={panelClass(
              "flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 text-base font-semibold hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden",
            )}
          >
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
            {t.stripDetails}
          </summary>
          <div className="pt-4">{form}</div>
        </details>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <h2
              ref={confirmHeading}
              tabIndex={-1}
              className="scroll-mt-24 text-2xl font-bold tracking-tight outline-none"
            >
              {t.confirmTitle}
            </h2>
            <p className="text-base text-muted-foreground">{t.confirmIntro}</p>
          </div>
          {form}
        </>
      )}

      {/* Screen readers announce the search and its failures; a result takes the focus instead. */}
      <div aria-live="polite">
        {match.step === "matching" && (
          <p className="flex items-center gap-2 text-base">
            <Loader2
              aria-hidden="true"
              className="size-5 animate-spin motion-reduce:animate-none"
            />
            {t.matching}
          </p>
        )}
        {match.step === "error" && <Notice kind="unknown">{t.matchError}</Notice>}
      </div>
      {match.step === "done" && (
        <MatchResult
          t={t}
          tSearch={tSearch}
          locale={locale}
          response={match.response}
          chosen={match.chosen}
          onChoose={(next) => {
            setEditing(false);
            setMatch({ ...match, chosen: next });
          }}
          onEdit={edit}
          brandRead={values.brand}
          stripIngredients={stripIngredients}
          facts={facts}
          tChecks={tChecks}
          disclaimer={disclaimer}
        />
      )}
      {chosen && startOverButton}

      {/* Explainability: what the reader saw and which image version each field came from. */}
      <details className={panelClass("group px-5 text-base")}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
          {t.howWeRead}
        </summary>
        <div className="flex flex-col gap-2 pb-5">
          <p>{t.readIn.replace("{seconds}", (reading.millis / 1000).toFixed(1))}</p>
          {(["front", "back"] as const).map((side) => {
            const deg = reading.skew[side];
            return deg ? (
              <p key={side}>
                {side === "front" ? t.frontPhoto : t.backPhoto}:{" "}
                {t.straightened.replace("{deg}", String(deg))}
              </p>
            ) : null;
          })}
          <ul className="text-sm">
            {rows.map(({ key, label }) => {
              const field = f[key];
              const source = reading.source[key];
              return (
                <li key={key}>
                  {label}: {field ? `${Math.round(field.confidence * 100)}%` : "-"}
                  {source && ` · ${t.variantUsed}: ${source.front} / ${source.back}`}
                </li>
              );
            })}
          </ul>
          <p className="font-medium">{t.rawText}</p>
          <pre className="max-h-64 overflow-auto rounded-xl bg-muted p-3 font-mono text-sm whitespace-pre-wrap">
            {best
              .map((r) => `[${r.variant}, ${Math.round(r.confidence)}%]\n${r.text}`)
              .join("\n\n")}
          </pre>
        </div>
      </details>
    </div>
  );
}

// ------------------------------------------------------------------ matching result

function MatchResult({
  t,
  tSearch,
  locale,
  response,
  chosen,
  onChoose,
  onEdit,
  brandRead,
  stripIngredients,
  facts,
  tChecks,
  disclaimer,
}: {
  t: T;
  tSearch: TSearch;
  locale: string;
  response: ScanMatchResponse;
  chosen: BrandCandidate | null;
  onChoose: (brand: BrandCandidate | null) => void;
  /** Opens the strip's details above the result, to correct them. */
  onEdit: () => void;
  brandRead: string;
  stripIngredients: Ingredient[];
  facts: StripFacts;
  tChecks: TChecks;
  disclaimer: string;
}) {
  const percent = (p: number) => `${Math.round(p * 100)}%`;
  const typeLink = (
    <Link
      href={`/${locale}/search?q=${encodeURIComponent(brandRead)}`}
      className={`${buttonVariants({ variant: "outline" })} w-fit`}
    >
      {t.typeInstead}
    </Link>
  );

  // A medicine is chosen (by the matcher, or by the user from the options).
  if (chosen) {
    const option = response.options.find((o) => o.brand.id === chosen.id);
    const auto = response.status === "match" && response.brand.id === chosen.id;
    return (
      <section className="flex flex-col gap-4">
        <div className={panelClass("flex flex-col gap-1 p-4 sm:p-6")}>
          <p className="text-base text-muted-foreground">{auto ? t.matchedTitle : t.youChose}</p>
          <p className="text-2xl font-bold tracking-tight">{chosen.name}</p>
          <p className="text-base text-muted-foreground">
            {[
              chosen.manufacturer,
              auto && fill(t.matchSure, { percent: percent(response.confidence) }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {chosen.discontinued && (
            <p className="text-sm text-muted-foreground">{t.discontinuedNote}</p>
          )}
          {option && <Evidence t={t} features={option.features} />}
          <Button variant="outline" className="mt-1 w-fit" onClick={() => onChoose(null)}>
            {t.notThisOne}
          </Button>
        </div>
        <ResultCard
          key={chosen.id}
          t={tChecks}
          locale={locale}
          disclaimer={disclaimer}
          input={{ ...facts, brandId: chosen.id, names: [...facts.names, chosen.name] }}
          edit={{ label: t.editDetails, onEdit }}
          savings={
            <BrandResult
              t={tSearch}
              title={tChecks.genericTitle}
              locale={locale}
              brandId={chosen.id}
              stripIngredients={stripIngredients}
              strip={{ mrp: facts.mrp, packSize: facts.packSize }}
            />
          }
        />
      </section>
    );
  }

  const reason = response.status === "abstain" ? response.reason : null;
  const message = {
    no_brand: t.abstainNoBrand,
    no_candidates: t.abstainNoCandidates,
    contradiction: t.abstainContradiction,
    strength_unknown: t.abstainStrength,
    unsure: t.abstainUnsure,
  }[reason ?? "unsure"];
  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      {response.status === "abstain" && <Notice kind="unknown">{message}</Notice>}
      {response.options.length > 0 && (
        <>
          <h3 className="text-xl font-semibold">{t.pickFromThese}</h3>
          <ul className="flex flex-col gap-2">
            {response.options.map((o: ScanOption) => (
              <li key={o.brand.id}>
                <BrandButton
                  t={tSearch}
                  brand={o.brand}
                  onChoose={() => onChoose(o.brand)}
                  extra={fill(t.optionSure, { percent: percent(o.probability) })}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {typeLink}
    </section>
  );
}

/** "Why we think so": each piece of evidence in words, never colour alone. */
function Evidence({ t, features }: { t: T; features: Features }) {
  const word = (value: number) =>
    value > 0 ? t.evAgrees : value < 0 ? t.evContradicts : t.evUnknown;
  const rows: [string, string][] = [
    [t.evName, fill(t.evNameScore, { percent: `${Math.round(features.name * 100)}%` })],
    [t.evStrength, word(features.strength)],
    [t.evIngredients, word(features.ingredients)],
    [t.evForm, word(features.form)],
    [t.evRelease, word(features.release)],
    [t.evMaker, features.maker > 0 ? t.evAgrees : t.evUnknown],
  ];
  return (
    <details className="group text-base">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
        {t.evidenceTitle}
      </summary>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pt-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="pt-2 text-sm text-muted-foreground">{t.evidenceNote}</p>
    </details>
  );
}

function ConfirmField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  confidence: number | null;
  multiline?: boolean;
  placeholder?: string;
  t: T;
  /** Extra controls under the field (the batch's "It matches my strip"). */
  children?: React.ReactNode;
}) {
  const id = useId();
  const hintId = useId();
  const unsure = props.confidence === null || props.confidence < CHECK_BELOW;
  const missing = props.confidence === null;
  const className = inputClass({ warn: unsure });
  return (
    <div className={`flex flex-col gap-1.5 ${props.multiline ? "sm:col-span-2" : ""}`}>
      <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-base font-semibold">
        {props.label}
        {unsure && (
          // Never colour alone: the amber border always comes with these words.
          <span className="rounded-full border border-status-warn/50 bg-status-warn-tint px-2.5 py-0.5 text-sm font-medium text-status-warn">
            {props.t.lowConfidence}
          </span>
        )}
      </label>
      {props.multiline ? (
        <textarea
          id={id}
          rows={3}
          value={props.value}
          placeholder={props.placeholder}
          aria-describedby={missing ? hintId : undefined}
          onChange={(e) => props.onChange(e.target.value)}
          className={className}
        />
      ) : (
        <input
          id={id}
          value={props.value}
          placeholder={props.placeholder}
          aria-describedby={missing ? hintId : undefined}
          onChange={(e) => props.onChange(e.target.value)}
          className={className}
        />
      )}
      {missing && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {props.t.notRead}
        </p>
      )}
      {props.children}
    </div>
  );
}
