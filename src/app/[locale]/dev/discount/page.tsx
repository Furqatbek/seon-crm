import { notFound } from "next/navigation";

import { initLocale, type LocaleParams } from "@/i18n/params";

import { DiscountPreview } from "./preview";

// Development only: the Change discount sheet with made-up charges, without a database.
export default async function DevDiscountPage({ params }: LocaleParams) {
  if (process.env.NODE_ENV !== "development") notFound();
  await initLocale(params);
  return <DiscountPreview />;
}
