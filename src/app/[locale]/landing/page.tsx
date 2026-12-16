import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LandingForm } from "@/components/landing/landing-form";
import { LanguageSwitch } from "@/components/shell/language-switch";
import { ThemeSwitch } from "@/components/shell/theme-switch";
import { Button } from "@/components/ui/button";
import { initLocale, type LocaleParams } from "@/i18n/params";
import type { Locale } from "@/i18n/routing";
import { displayPhone, landingPhotoUrl, mapEmbedUrl, mapLinkUrl, pickText } from "@/lib/domain/landing";
import { formatMoney } from "@/lib/format";
import { formsBaseUrl } from "@/lib/forms/url";
import { getLandingPage } from "@/lib/landing/queries";

// The centre's website: one public page. On the website's address
// (LANDING_HOST) the proxy serves it at / and /<locale>; on the staff address
// it is the owner's preview. docs/SPEC.md → "Landing page".

const LOGO = "/brand/seon-topik.png";
/** The languages a lead form comes in; the form chooses for anyone else. */
const FORM_LANGUAGES = ["uz", "ru", "en"];

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace: "landing" });
  return {
    title: `${t("brand")} — ${t("defaultTitle")}`,
    description: t("defaultSubtitle"),
    openGraph: { title: t("brand"), description: t("defaultSubtitle"), images: [LOGO] },
  };
}

function Block({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto flex w-full max-w-5xl scroll-mt-20 flex-col gap-6 px-4 py-10 sm:py-14">
      <h2 className="text-title text-text">{title}</h2>
      {children}
    </section>
  );
}

async function Page({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "landing" });
  const page = await getLandingPage();
  if (!page) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <Image src={LOGO} alt="" width={500} height={500} priority className="size-32" />
        <h1 className="text-large-title text-text">{t("brand")}</h1>
        <p className="text-body text-text-secondary">{t("notReady")}</p>
      </main>
    );
  }

  const text = (value: Parameters<typeof pickText>[0]) => pickText(value, locale);
  const title = text(page.texts.hero_title) || t("defaultTitle");
  const subtitle = text(page.texts.hero_subtitle) || t("defaultSubtitle");
  const address = text(page.texts.address);
  const hours = text(page.texts.hours);
  const formsUrl = process.env.FORM_SIGNING_SECRET ? formsBaseUrl(process.env.FORMS_HOST) : null;
  const form = formsUrl && page.formSlug ? { baseUrl: formsUrl, slug: page.formSlug } : null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const appStore = process.env.APP_STORE_URL?.trim() || null;
  const googlePlay = process.env.GOOGLE_PLAY_URL?.trim() || null;
  const hasMap = page.latitude !== null && page.longitude !== null;
  const hasContacts = Boolean(page.phone || page.telegram || page.instagram || address || hours || hasMap);

  const contactButtons = (
    <div className="flex flex-wrap gap-2">
      {page.phone ? (
        <Button asChild variant="secondary">
          <a href={`tel:${page.phone}`}>{t("call")}</a>
        </Button>
      ) : null}
      {page.telegram ? (
        <Button asChild variant="secondary">
          <a href={`https://t.me/${page.telegram}`} target="_blank" rel="noreferrer">
            {t("telegram")}
          </a>
        </Button>
      ) : null}
      {page.instagram ? (
        <Button asChild variant="secondary">
          <a href={`https://instagram.com/${page.instagram}`} target="_blank" rel="noreferrer">
            {t("instagram")}
          </a>
        </Button>
      ) : null}
    </div>
  );

  return (
    <>
      {page.published ? null : (
        <p role="status" className="bg-warning-tint px-4 py-2 text-center text-footnote text-text">
          {t("unpublished")}
        </p>
      )}
      <main className="flex flex-1 flex-col">
        <section className="bg-brand-tint">
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-8 px-4 py-12 sm:py-16 md:flex-row md:justify-between">
            <div className="flex max-w-xl flex-col items-start gap-4">
              <h1 className="text-large-title break-words text-text">{title}</h1>
              <p className="text-headline break-words font-normal text-text-secondary">{subtitle}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild variant="primary">
                  <a href="#signup">{t("signUp")}</a>
                </Button>
                {page.phone ? (
                  <Button asChild variant="secondary">
                    <a href={`tel:${page.phone}`}>{displayPhone(page.phone)}</a>
                  </Button>
                ) : null}
              </div>
            </div>
            <Image src={LOGO} alt="" width={500} height={500} priority className="size-48 shrink-0 md:size-72" />
          </div>
        </section>

        {page.courses.length > 0 ? (
          <Block id="courses" title={t("courses")}>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.courses.map((course, index) => (
                <li key={index} className="flex flex-col gap-2 rounded-card border border-border bg-bg p-4">
                  <h3 className="text-headline break-words text-text">{text(course.title)}</h3>
                  {text(course.text) ? <p className="text-body break-words whitespace-pre-line text-text-secondary">{text(course.text)}</p> : null}
                  {course.price !== null ? (
                    <p className="mt-auto pt-2 text-body font-semibold text-brand-ink">{t("perMonth", { price: formatMoney(BigInt(course.price), locale) })}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Block>
        ) : null}

        {page.teachers.length > 0 ? (
          <Block id="teachers" title={t("teachers")}>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {page.teachers.map((teacher, index) => (
                <li key={index} className="flex flex-col items-center gap-2 rounded-card border border-border bg-bg p-4 text-center">
                  {teacher.photoPath && supabaseUrl ? (
                    // A public file in the centre's own bucket.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={landingPhotoUrl(supabaseUrl, teacher.photoPath)} alt="" loading="lazy" className="size-24 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden className="flex size-24 items-center justify-center rounded-full bg-brand-tint text-title text-brand-ink">
                      {teacher.name.trim().slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <h3 className="text-headline break-words text-text">{teacher.name}</h3>
                  {text(teacher.role) ? <p className="text-footnote break-words text-text-secondary">{text(teacher.role)}</p> : null}
                </li>
              ))}
            </ul>
          </Block>
        ) : null}

        {page.results.length > 0 ? (
          <Block id="results" title={t("results")}>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.results.map((result, index) => (
                <li key={index} className="flex flex-col gap-2 rounded-card border border-border bg-bg p-4">
                  <p className="text-body break-words whitespace-pre-line text-text">{text(result.text)}</p>
                  <p className="mt-auto pt-2 text-footnote text-text-secondary">{result.name}</p>
                </li>
              ))}
            </ul>
          </Block>
        ) : null}

        <section className="bg-bg-subtle">
          <Block id="app" title={t("app")}>
            <p className="max-w-2xl text-body text-text-secondary">{t("appText")}</p>
            {appStore || googlePlay ? (
              <div className="flex flex-wrap gap-2">
                {appStore ? (
                  <Button asChild variant="secondary">
                    <a href={appStore} target="_blank" rel="noreferrer">
                      {t("appStore")}
                    </a>
                  </Button>
                ) : null}
                {googlePlay ? (
                  <Button asChild variant="secondary">
                    <a href={googlePlay} target="_blank" rel="noreferrer">
                      {t("googlePlay")}
                    </a>
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Block>
        </section>

        <Block id="signup" title={t("signUpTitle")}>
          {form ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="flex flex-col gap-4">
                <p className="text-body text-text-secondary">{t("signUpText")}</p>
                {contactButtons}
              </div>
              <div className="overflow-hidden rounded-card border border-border bg-bg">
                <LandingForm baseUrl={form.baseUrl} slug={form.slug} language={FORM_LANGUAGES.includes(locale) ? locale : null} title={t("formTitle")} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-body text-text-secondary">{t("noFormText")}</p>
              {contactButtons}
            </div>
          )}
        </Block>

        {hasContacts ? (
          <section className="bg-bg-subtle">
            <Block id="contacts" title={t("contacts")}>
              <div className="grid gap-6 md:grid-cols-2">
                <dl className="flex flex-col gap-4">
                  {address ? (
                    <div>
                      <dt className="text-footnote text-text-secondary">{t("address")}</dt>
                      <dd className="text-body break-words whitespace-pre-line text-text">{address}</dd>
                    </div>
                  ) : null}
                  {hours ? (
                    <div>
                      <dt className="text-footnote text-text-secondary">{t("hours")}</dt>
                      <dd className="text-body break-words whitespace-pre-line text-text">{hours}</dd>
                    </div>
                  ) : null}
                  {page.phone ? (
                    <div>
                      <dt className="text-footnote text-text-secondary">{t("phone")}</dt>
                      <dd className="text-body text-text">
                        <a href={`tel:${page.phone}`} className="text-brand-ink hover:text-brand-ink-hover">
                          {displayPhone(page.phone)}
                        </a>
                      </dd>
                    </div>
                  ) : null}
                  {contactButtons}
                </dl>
                {hasMap ? (
                  <div className="flex flex-col gap-2">
                    <iframe
                      src={mapEmbedUrl(page.latitude as number, page.longitude as number)}
                      title={t("map")}
                      loading="lazy"
                      className="h-72 w-full rounded-card border border-border"
                    />
                    <a
                      href={mapLinkUrl(page.latitude as number, page.longitude as number)}
                      target="_blank"
                      rel="noreferrer"
                      className="self-start text-footnote text-brand-ink hover:text-brand-ink-hover"
                    >
                      {t("openMap")}
                    </a>
                  </div>
                ) : null}
              </div>
            </Block>
          </section>
        ) : null}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-footnote text-text-secondary">
          <span>
            © {new Date().getFullYear()} {t("brand")}
          </span>
          <Link href={`/${locale}/privacy`} className="text-brand-ink hover:text-brand-ink-hover">
            {t("privacy")}
          </Link>
        </div>
      </footer>
    </>
  );
}

export default async function LandingPage({ params }: LocaleParams) {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace: "landing" });
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="sticky top-0 z-10 border-b border-border bg-bg">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2">
            <Image src={LOGO} alt="" width={500} height={500} priority className="size-10" />
            <span className="text-headline text-text">{t("brand")}</span>
          </div>
          <div className="flex items-center gap-1">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        </div>
      </header>
      <Suspense fallback={<div className="flex-1" />}>
        <Page locale={locale} />
      </Suspense>
    </div>
  );
}
