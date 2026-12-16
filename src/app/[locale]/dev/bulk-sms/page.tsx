import { notFound } from "next/navigation";
import { Suspense } from "react";

import { initLocale, type LocaleParams } from "@/i18n/params";

import { BulkSmsPreview } from "./preview";

type Props = LocaleParams & { searchParams: Promise<{ view?: string }> };

async function Preview({ searchParams }: Pick<Props, "searchParams">) {
  const { view } = await searchParams;
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 p-4 sm:p-8">
      <BulkSmsPreview view={view} />
    </div>
  );
}

// Development only: the bulk SMS sheet and the saved texts with made-up data,
// without a database. ?view=texts for Settings → Templates.
export default async function DevBulkSmsPage({ params, searchParams }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  await initLocale(params);
  return (
    <Suspense fallback={null}>
      <Preview searchParams={searchParams} />
    </Suspense>
  );
}
