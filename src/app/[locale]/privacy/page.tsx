import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LanguageSwitch } from "@/components/shell/language-switch";
import { ThemeSwitch } from "@/components/shell/theme-switch";
import { initLocale, type LocaleParams } from "@/i18n/params";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

const LOGO = "/brand/seon-topik.png";

/** The policy the owner wrote in Settings, in this language, or in the first language that has one. */
async function policy(locale: Locale): Promise<{ centre: string | null; text: string }> {
  const supabase = await createClient();
  if (!supabase) return { centre: null, text: "" };
  const { data } = await supabase.rpc("app_centre_info");
  const info = (data ?? {}) as { centre_name?: string; privacy_policy?: Record<string, string> };
  const texts = info.privacy_policy ?? {};
  const text = [locale, "uz", "ru", "en"].map((language) => texts[language]?.trim()).find(Boolean) ?? "";
  return { centre: info.centre_name ?? null, text };
}

async function Policy({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "privacy" });
  const { centre, text } = await policy(locale);
  return (
    <>
      <header className="flex flex-col gap-1">
        {centre ? <p className="text-footnote text-text-secondary">{centre}</p> : null}
        <h1 className="text-large-title break-words text-text">{t("title")}</h1>
      </header>
      {text ? (
        <p className="text-body break-words whitespace-pre-line text-text">{text}</p>
      ) : (
        <p className="text-body text-text-secondary">{t("empty")}</p>
      )}
      <section className="flex flex-col gap-2 border-t border-border pt-6">
        <h2 className="text-headline text-text">{t("deleteTitle")}</h2>
        <p className="text-body break-words whitespace-pre-line text-text">{t("deleteBody")}</p>
      </section>
    </>
  );
}

// The student app's privacy policy as a web page: the address both stores ask
// for. Open to everyone, signed in or not. The text is the one from
// Settings → About and Privacy, which the app shows too.
export default async function PrivacyPage({ params }: LocaleParams) {
  const locale = await initLocale(params);
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="flex items-center justify-between gap-2 p-4">
        <Image src={LOGO} alt="" width={500} height={500} priority className="size-10" />
        <div className="flex gap-1">
          <ThemeSwitch />
          <LanguageSwitch />
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 pb-16">
        <Suspense fallback={null}>
          <Policy locale={locale} />
        </Suspense>
      </main>
    </div>
  );
}
