import Link from "next/link";
import Form from "next/form";
import { notFound } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  ListChecks,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import { HeroScene } from "@/components/hero-scene";
import { HomeChecks } from "@/components/home-checks";
import { CountUp, Reveal } from "@/components/motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { inputClass, panelClass } from "@/components/ui/field";
import { refreshDates } from "@/lib/data-sources";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatRupees } from "@/lib/savings";

// Numbers on this page come from Medicheck's own data, never typed in for effect:
// - the price example: Telmikind 40 at ₹38.59 for 10 (2022 brand dataset) and the Jan Aushadhi
//   product with exactly the same composition at ₹12.38 for 10 (docs/report.md, section 1.1);
// - the counts come from the `data_sources` table, written by the monthly refresh.
const EXAMPLE = { brandPerTablet: 3.86, genericPerTablet: 1.24 };

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = await getDictionary(locale);
  const t = dict.home;
  const rupees = (x: number) => formatRupees(x, `${locale}-IN`);
  const rows = await refreshDates();
  const count = (source: string) => rows?.find((r) => r.source === source)?.rows_loaded ?? null;

  const stats = [
    { value: count("kendras"), label: t.statKendras },
    { value: count("cdsco_alerts"), label: t.statAlerts },
    { value: count("brands"), label: t.statBrands },
    { value: count("nppa"), label: t.statCeilings },
  ].filter((s): s is { value: number; label: string } => s.value !== null);

  const sources = {
    generic: "PMBI",
    batch: "CDSCO",
    price: "NPPA",
    banned: "CDSCO",
    kendra: "PMBI",
  };
  const checks = (["generic", "batch", "price", "banned", "kendra"] as const).map((key) => ({
    key,
    title: t.checks[key],
    body: t.checkBodies[key],
    source: sources[key],
  }));

  const steps: { icon: LucideIcon; title: string; body: string }[] = [
    { icon: Camera, title: t.step1, body: t.scanBody },
    { icon: ListChecks, title: t.step2, body: t.step2Body },
    { icon: ShieldCheck, title: t.step3, body: t.step3Body },
  ];
  const h2 = "text-[1.75rem] leading-tight font-bold tracking-tight sm:text-4xl";

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 outline-none sm:gap-24 sm:px-6"
    >
      {/* Hero: what Medicheck does, then the three tasks people come for: scan, type, find a shop. */}
      <section className="grid items-center gap-8 pt-8 sm:pt-12 lg:grid-cols-2 lg:gap-6 lg:pt-10">
        <div className="flex min-w-0 flex-col gap-5">
          <h1 className="text-[clamp(2rem,9vw,2.6rem)] leading-[1.1] font-bold tracking-tight wrap-anywhere sm:text-5xl lg:text-[3.4rem]">
            {t.heroTitle}
          </h1>
          <p className="max-w-[40ch] text-lg leading-relaxed text-muted-foreground sm:text-xl">
            {t.tagline}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link
              href={`/${locale}/scan`}
              className={buttonVariants({ size: "xl", className: "w-full sm:w-fit" })}
            >
              <Camera aria-hidden="true" />
              {t.scanCta}
            </Link>
            <Link
              href={`/${locale}/story`}
              className="inline-flex min-h-12 items-center gap-2 text-base font-medium text-brand underline underline-offset-4 hover:decoration-2 focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
              {dict.story.link}
              <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          </div>
          {/* A plain GET form: it works before (and without) any JavaScript. The search page reads
              ?q= and searches straight away. */}
          <Form
            action={`/${locale}/search`}
            role="search"
            className="flex w-full max-w-lg flex-col gap-2"
          >
            <label htmlFor="home-name" className="text-base font-medium">
              {t.typeLabel}
            </label>
            <div className="flex gap-2">
              <input
                id="home-name"
                name="q"
                required
                minLength={3}
                maxLength={60}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="search"
                className={inputClass({ className: "min-h-14 min-w-0 flex-1" })}
              />
              <Button type="submit" size="xl" variant="outline" className="px-4 sm:px-6">
                <Search aria-hidden="true" />
                <span className="max-sm:sr-only">{dict.search.submit}</span>
              </Button>
            </div>
          </Form>
          <p className="flex items-start gap-2 text-base text-muted-foreground">
            <Lock aria-hidden="true" className="mt-1 size-5 shrink-0" />
            {t.privacy}
          </p>
        </div>
        <HeroScene />
      </section>

      {/* The third task, one tap from the top. */}
      <Link
        href={`/${locale}/kendras`}
        className={panelClass(
          "group flex min-h-20 items-center gap-4 p-5 transition-colors hover:border-brand hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none sm:p-6",
        )}
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <MapPin aria-hidden="true" className="size-6" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xl font-semibold">{t.kendraTitle}</span>
          <span className="text-base text-muted-foreground">{t.kendraBody}</span>
        </span>
        <ArrowRight
          aria-hidden="true"
          className="size-6 shrink-0 text-brand transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
        />
      </Link>

      <section aria-labelledby="steps-title" className="flex flex-col gap-8">
        <h2 id="steps-title" className={h2}>
          {t.stepsTitle}
        </h2>
        <Reveal as="ol" group className="grid gap-6 md:grid-cols-3 md:gap-8">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li
              key={title}
              className="flex gap-4 md:flex-col"
              style={{ "--i": i } as React.CSSProperties}
            >
              <span className="relative flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon aria-hidden="true" className="size-6" />
                <span className="tabular absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
              </span>
              <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="text-base text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </Reveal>
      </section>

      <section aria-labelledby="checks-title" className="flex flex-col gap-8">
        <h2 id="checks-title" className={h2}>
          {t.checksTitle}
        </h2>
        <HomeChecks items={checks} />
      </section>

      <section
        aria-labelledby="example-title"
        className="grid items-center gap-6 rounded-xl bg-accent/50 p-5 sm:p-10 lg:grid-cols-[1fr_1.3fr] lg:gap-12"
      >
        <div className="flex flex-col gap-3">
          <h2 id="example-title" className={h2}>
            {t.exampleTitle}
          </h2>
          <p className="text-base text-muted-foreground">{t.exampleNote}</p>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div className={panelClass("flex flex-col justify-between gap-2 p-5 sm:p-6")}>
            <dt className="text-base text-muted-foreground">{t.exampleBrand}</dt>
            <dd className="tabular font-heading text-4xl font-bold tracking-tight">
              {rupees(EXAMPLE.brandPerTablet)}
            </dd>
          </div>
          <div
            className={panelClass("flex flex-col justify-between gap-2 border-brand p-5 sm:p-6")}
          >
            <dt className="text-base text-muted-foreground">{t.exampleGeneric}</dt>
            <dd className="font-heading text-4xl font-bold tracking-tight text-brand">
              <CountUp
                value={EXAMPLE.genericPerTablet}
                locale={locale}
                format={{ style: "currency", currency: "INR", minimumFractionDigits: 2 }}
              />
            </dd>
          </div>
        </dl>
      </section>

      {/* Real counts from the latest data refresh, and where to read about the data and privacy. */}
      <section aria-labelledby="stats-title" className="flex flex-col gap-8">
        <h2 id="stats-title" className={h2}>
          {t.statsTitle}
        </h2>
        {stats.length > 0 && (
          <>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
              {stats.map(({ value, label }) => (
                <li key={label} className="flex flex-col gap-1">
                  <CountUp
                    value={value}
                    locale={locale}
                    className="font-heading text-3xl font-bold tracking-tight sm:text-4xl"
                  />
                  <span className="text-base text-muted-foreground">{label}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">{t.statsNote}</p>
          </>
        )}
        <Link
          href={`/${locale}/about`}
          className="inline-flex min-h-12 w-fit items-center gap-2 text-base font-medium text-brand underline underline-offset-4 hover:decoration-2 focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          <BookOpen aria-hidden="true" className="size-5 shrink-0" />
          {t.aboutLink}
        </Link>
      </section>
    </main>
  );
}
