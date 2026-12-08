"use client";

import { DiscountSheet } from "@/components/enrolments/discount-sheet";

export function DiscountPreview() {
  return (
    <DiscountSheet
      onClose={() => {}}
      target={{
        enrollmentId: "00000000-0000-4000-8000-000000000001",
        student: { full_name: "Dilnoza Karimova" },
        group: { name: "TOPIK I · A" },
        discountKind: "percent",
        discountValue: 15,
        sample: [
          { chargeId: "1", billingMonth: "2026-12-01", oldAmount: 600000, newAmount: 510000, byHand: false },
          { chargeId: "2", billingMonth: "2027-01-01", oldAmount: 350000, newAmount: 298000, byHand: false },
          { chargeId: "3", billingMonth: "2027-02-01", oldAmount: 400000, newAmount: 400000, byHand: true },
        ],
      }}
    />
  );
}
