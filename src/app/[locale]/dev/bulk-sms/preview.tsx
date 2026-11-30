"use client";

import { SmsTexts } from "@/components/settings/sms-texts";
import { BulkSmsSheet } from "@/components/students/bulk-sms-sheet";
import type { BulkSmsSetup, SmsText } from "@/lib/bulk-sms/actions";

const texts: SmsText[] = [
  { id: "t1", name: "Dam olish kuni", body_uz: "Hurmatli {student}, ertaga dars boʻlmaydi. {centre}", body_ru: "Уважаемый {student}, завтра занятий нет. {centre}", body_en: null },
  { id: "t2", name: "Imtihon eslatmasi", body_uz: "{student}, shanba kuni soat 10:00 da sinov imtihoni. {centre}", body_ru: null, body_en: null },
];
const setup: BulkSmsSetup = {
  texts,
  smsConfigured: true,
  sends: [
    { id: "s1", created_at: "2026-11-28T09:15:00+05:00", template_name: "Dam olish kuni", group_names: null, sender: "Madina Yoʻldosheva", recipients: 184, sent: 181, failed: 3, waiting: 0 },
    { id: "s2", created_at: "2026-11-21T16:40:00+05:00", template_name: "Imtihon eslatmasi", group_names: ["TOPIK I · Kechki", "TOPIK II · Shanba"], sender: "Jasur Karimov", recipients: 42, sent: 20, failed: 0, waiting: 22 },
  ],
};

/** The bulk SMS screens with made-up data. */
export function BulkSmsPreview({ view }: { view: string | undefined }) {
  if (view === "texts") return <SmsTexts texts={texts} centreName="Seon Topik" />;
  return (
    <BulkSmsSheet
      open
      groups={[
        { id: "g1", name: "TOPIK I · Kechki" },
        { id: "g2", name: "TOPIK II · Shanba" },
        { id: "g3", name: "Boshlangʻich · Ertalabki" },
      ]}
      demo={{ setup, preview: { ok: true, recipients: 184, sms: 184, sample: "Hurmatli Aziza Karimova, ertaga dars bo'lmaydi. Seon Topik" } }}
      onClose={() => {}}
    />
  );
}
