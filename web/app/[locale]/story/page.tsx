import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Barlow_Condensed,
  Newsreader,
  Noto_Serif_Devanagari,
  Noto_Serif_Tamil,
} from "next/font/google";
import { ArrowRight } from "lucide-react";
import { PhotoMock, ReadMock, ResultMock } from "@/components/story/mockups";
import { Once } from "@/components/story/once";
import { SmoothScroll } from "@/components/story/smooth-scroll";
import { StoryHero } from "@/components/story/story-hero";
import { TrustDemo } from "@/components/story/trust-demo";
import { Highlighted, Words } from "@/components/story/words";
import { refreshDates } from "@/lib/data-sources";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatRupees } from "@/lib/savings";
import "./story.css";

// The story page: a scroll-driven introduction to Medicheck, for a presentation or a curious
// visitor. The home page stays the quick way to a scan. Look and motion: story.css.

// Used on this page only, so no other page downloads them.
const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: "700", variable: "--font-barlow" });
const serifDevanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  preload: false,
  variable: "--font-serif-devanagari",
});
const serifTamil = Noto_Serif_Tamil({
  subsets: ["tamil"],
  preload: false,
  variable: "--font-serif-tamil",
});

// Real values only (docs/report.md, section 1.1): Telmikind 40 at ₹38.59 for 10 in the 2022 brand
// data, and the Jan Aushadhi product with exactly the same composition at ₹12.38 for 10.
const BRAND = 38.59 / 10;
const GENERIC = 12.38 / 10;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/story">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { story } = await getDictionary(locale);
  return { title: story.metaTitle, description: story.metaDescription };
}

export default async function StoryPage({ params }: PageProps<"/[locale]/story">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = await getDictionary(locale);
  const t = dict.story;
  const rupees = (x: number) => formatRupees(x, `${locale}-IN`);
  const rows = await refreshDates();
  const count = (source: string) =>
    rows?.find((r) => r.source === source)?.rows_loaded.toLocaleString(`${locale}-IN`);

  const scan = (
    <Link href={`/${locale}/scan`} className="story-button">
      {dict.home.scanCta}
      <ArrowRight aria-hidden="true" className="size-5" />
    </Link>
  );
  const numbers = [
    { value: `${rupees(BRAND)} / ${rupees(GENERIC)}`, label: t.s2Price },
    { value: count("cdsco_alerts"), label: dict.home.statAlerts },
    { value: count("kendras"), label: dict.home.statKendras },
  ].filter((n) => n.value);

  const steps = [
    {
      title: dict.home.step1,
      body: t.step1Body,
      mock: <PhotoMock label={t.mock1} t={dict.scan} />,
    },
    {
      title: dict.home.step2,
      body: t.step2Body,
      mock: <ReadMock label={t.mock2} t={dict.scan} />,
    },
    {
      title: dict.home.step3,
      body: t.step3Body,
      note: t.saveNote,
      mock: (
        <ResultMock
          label={t.mock3}
          t={dict.checks}
          amount={rupees((BRAND - GENERIC) * 30)}
          amountLabel={t.saveLabel}
        />
      ),
    },
  ];
  const more = [
    { who: t.more1, go: t.more1Go, href: `/${locale}/search` },
    { who: t.more2, go: t.more2Go, href: `/${locale}/kendras` },
    { who: t.more3, go: t.more3Go, href: `/${locale}/about` },
    { who: t.more4, go: t.more4Go, href: "https://github.com/ayushanupam32-pixel/medicheck" },
  ];

  return (
    <main
      id="main"
      tabIndex={-1}
      className={`story ${newsreader.variable} ${barlow.variable} ${serifDevanagari.variable} ${serifTamil.variable}`}
    >
      <SmoothScroll />
      <StoryHero sign={t.sign}>
        <div className="story-scene" data-scene="0">
          <Words as="h1" text={t.s1Title} className="display" />
          <p className="lead">{t.s1Body}</p>
          {scan}
        </div>
        <div className="story-scene" data-scene="1">
          <Words text={t.s2Title} />
          <p className="lead">{t.s2Body}</p>
          <dl className="story-numbers">
            {numbers.map(({ value, label }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="story-number">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="story-scene" data-scene="2">
          <Words text={t.s3Title} className="display" />
          <p className="lead">{t.s3Body}</p>
        </div>
        <div className="story-scene" data-scene="3">
          <Words text={t.s4Title} />
          <ol className="story-lines">
            {[t.s4a, t.s4b, t.s4c, t.s4d, t.s4e].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </div>
        <div className="story-scene" data-scene="4">
          <Words text={t.s5Title} className="display" />
          <p className="lead">{t.s5Body}</p>
          {scan}
        </div>
      </StoryHero>

      <section aria-labelledby="story-steps" className="paper">
        <div className="wrap">
          <Once>
            <Words id="story-steps" text={t.stepsTitle} />
          </Once>
          <ol className="steps">
            {steps.map(({ title, body, note, mock }, i) => (
              <Once as="li" key={title} className="step">
                <div className="step-text">
                  <span aria-hidden="true" className="step-number story-number">
                    {i + 1}
                    <span>{i + 1}</span>
                  </span>
                  <Words as="h3" text={title} />
                  <p>{body}</p>
                  {note && <p className="note">{note}</p>}
                </div>
                <div className="step-mock">{mock}</div>
              </Once>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="story-trust" className="night">
        <div className="wrap">
          <Once className="section-head">
            <Words id="story-trust" text={t.trustTitle} />
            <p className="lead">{t.trustBody}</p>
          </Once>
          <TrustDemo
            t={{
              button: t.trustButton,
              again: t.trustAgain,
              offlineTry: t.trustOffline,
              offlineDone: t.trustOfflineDone,
              zero: t.trustZero,
              error: dict.scan.error,
              readIn: dict.scan.readIn,
              photoAlt: t.trustPhoto,
              stages: {
                "loading-model": dict.scan.loadingModel,
                preparing: dict.scan.preparing,
                reading: dict.scan.reading,
                "reading-more": dict.scan.readingMore,
              },
              fields: {
                brand: dict.scan.brand,
                batchNo: dict.scan.batchNo,
                mrp: dict.scan.mrp,
                expDate: dict.scan.expDate,
              },
            }}
          />
          <p className="note">{t.trustSent}</p>
        </div>
      </section>

      <section aria-labelledby="story-examples" className="paper">
        <div className="wrap">
          <Once>
            <Words id="story-examples" text={t.examplesTitle} />
          </Once>
          <div className="examples">
            <Once as="article" className="example large">
              <h3>{t.ex1Title}</h3>
              <Highlighted text={t.ex1Body} />
              <dl>
                {[
                  { label: t.ex1Brand, value: BRAND, share: 1 },
                  { label: t.ex1Generic, value: GENERIC, share: GENERIC / BRAND },
                ].map(({ label, value, share }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className="story-number">{rupees(value)}</dd>
                    <span
                      aria-hidden="true"
                      className="price-bar"
                      style={{ "--share": share } as React.CSSProperties}
                    />
                  </div>
                ))}
              </dl>
            </Once>
            <Once as="article" className="example">
              <h3>{t.ex2Title}</h3>
              <Highlighted text={t.ex2Body} />
            </Once>
            <Once as="article" className="example">
              <h3>{t.ex3Title}</h3>
              <Highlighted text={t.ex3Body} />
            </Once>
          </div>

          <div className="more">
            <h2 className="small">{t.moreTitle}</h2>
            <ul>
              {more.map(({ who, go, href }) => (
                <li key={href}>
                  <Link href={href}>
                    <span>{who}</span>
                    <strong>
                      {go}
                      <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                    </strong>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="story-close" className="night close">
        <Once className="wrap">
          <Words id="story-close" text={t.closeTitle} className="display" />
          {scan}
          <p className="note">{dict.common.disclaimer}</p>
        </Once>
      </section>
    </main>
  );
}
