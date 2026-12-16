/* eslint-disable jsx-a11y/alt-text -- these are PDF images, not HTML: they take no alt text */
import { Document, Image, Page, Path, Svg, Text, View } from "@react-pdf/renderer";
import QRCode from "qrcode";

/**
 * The student card, front and back, as a PDF: the "Student ID card, dark"
 * design (440 × 700 px artboards) at the size of a bank card held upright.
 *
 * The card is a printed document, not a screen: its palette and its Uzbek
 * wording are the design's own and live here, not in tokens.css or messages/.
 */

/** 54 mm wide; the height keeps the design's 440 : 700. */
const CARD_WIDTH_PT = (54 / 25.4) * 72;
const K = CARD_WIDTH_PT / 440;
/** A length of the design, in px, as PDF points. */
const px = (value: number) => value * K;
export const CARD_SIZE = { width: px(440), height: px(700) };

const INK = {
  paper: "#17130E",
  panel: "#211B14",
  line: "#3A3228",
  accent: "#F7931E",
  accentSoft: "#F7B25E",
  muted: "#B8AC9C",
  text: "#FFFFFF",
  qrPaper: "#FFFFFF",
  qrInk: "#000000",
};

const TEXT = {
  role: "OʻQUVCHI",
  nameLabel: "ISM FAMILIYA",
  phoneLabel: "MARKAZ TELEFONI",
  scanTitle: "Davomat uchun skanerlang",
  scanBody: "Darsdan oldin ushbu kartani qabulxonada koʻrsating.",
  foundTitle: "Kartani topib oldingizmi?",
  foundBody: (centre: string) =>
    `Ushbu karta ${centre} oʻquv markazi oʻquvchisiga tegishli. Iltimos, uni markazga qaytaring yoki bizga qoʻngʻiroq qiling.`,
  ownerOnly: "Karta faqat egasi uchun amal qiladi va boshqa shaxsga berilmaydi.",
};

export type CardCentre = {
  name: string;
  /** Formatted for reading, or null when the centre has not entered one. */
  phone: string | null;
  address: string | null;
  social: string | null;
};
export type CardStudent = { fullName: string; code: string };

const DISPLAY = "Chakra Petch";
const BODY = "Inter";
/** Chakra Petch has Latin letters only: any other name is set in Inter. */
const latinOnly = (text: string) => /^[\u0000-ɏʻʼ‘’\s]*$/.test(text);

/** The name on two lines, as drawn: the first word, then the rest. */
export function nameLines(fullName: string): string[] {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return words.length < 2 ? words : [words[0], words.slice(1).join(" ")];
}

/** The largest size up to the design's 46 px at which the longest line still fits the card. */
export function nameSize(lines: string[]): number {
  const longest = Math.max(1, ...lines.map((line) => line.length));
  // A Chakra Petch Bold letter is about 0.62 of its size wide; 358 px is the room beside the bar.
  return Math.max(22, Math.min(46, Math.floor(358 / (longest * 0.62))));
}

/**
 * The code as dark squares, in the design's px, without a margin. Capitals
 * let the QR code use its compact letters-and-digits mode: fewer, larger
 * squares on a small card. The scanner reads either case.
 */
export function qrPath(code: string, size: number): string {
  const { modules } = QRCode.create(code.toUpperCase(), { errorCorrectionLevel: "M" });
  const cell = size / modules.size;
  let path = "";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) path += `M${col * cell} ${row * cell}h${cell}v${cell}h${-cell}z`;
    }
  }
  return path;
}

function Chrome({ side }: { side: "front" | "back" }) {
  return (
    <>
      <View style={{ position: "absolute", top: 0, width: px(14), height: px(700), backgroundColor: INK.accent, ...(side === "front" ? { left: 0 } : { right: 0 }) }} />
      {/* Where the lanyard slot is punched. */}
      <View style={{ position: "absolute", left: px(side === "front" ? 199 : 185), top: px(18), width: px(56), height: px(12), borderRadius: px(6), backgroundColor: INK.line }} />
    </>
  );
}

const label = { fontFamily: BODY, fontWeight: 600, fontSize: px(11), letterSpacing: px(3), color: INK.muted } as const;

function Front({ student, centre, logo }: { student: CardStudent; centre: CardCentre; logo: Buffer }) {
  const lines = nameLines(student.fullName);
  const size = nameSize(lines);
  const nameFont = latinOnly(student.fullName) ? { fontFamily: DISPLAY, fontWeight: 700 } : { fontFamily: BODY, fontWeight: 600 };
  return (
    <Page size={CARD_SIZE} style={{ backgroundColor: INK.paper, color: INK.text, fontFamily: BODY, flexDirection: "column" }}>
      <Image src={logo} style={{ position: "absolute", top: px(130), left: px(440 + 150 - 402), height: px(480), width: px(402), opacity: 0.08 }} />
      <Chrome side="front" />
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingTop: px(48), paddingRight: px(36), paddingLeft: px(46) }}>
        <Image src={logo} style={{ height: px(96), width: px(80.4) }} />
        <Text style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: px(12), letterSpacing: px(3), color: INK.accentSoft, borderWidth: px(1.5), borderColor: INK.accent, borderRadius: px(4), paddingVertical: px(7), paddingLeft: px(12), paddingRight: px(9) }}>
          {TEXT.role}
        </Text>
      </View>
      <View style={{ flexGrow: 1, flexDirection: "column", justifyContent: "flex-end", paddingRight: px(36), paddingBottom: px(34), paddingLeft: px(46) }}>
        <Text style={{ ...label, marginBottom: px(8) }}>{TEXT.nameLabel}</Text>
        {lines.map((line, index) => (
          <Text key={index} style={{ ...nameFont, fontSize: px(size), lineHeight: 1.05, color: INK.text }}>
            {line}
          </Text>
        ))}
        <View style={{ width: px(64), height: px(5), backgroundColor: INK.accent, marginTop: px(22), marginBottom: px(20) }} />
        {centre.phone ? (
          <>
            <Text style={{ ...label, marginBottom: px(6) }}>{TEXT.phoneLabel}</Text>
            <Text style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: px(24), lineHeight: 1.15, color: INK.accentSoft }}>{centre.phone}</Text>
          </>
        ) : null}
      </View>
      <View style={{ height: px(190), backgroundColor: INK.panel, borderTopWidth: px(1), borderTopColor: INK.line, flexDirection: "row", alignItems: "center", paddingRight: px(36), paddingLeft: px(46) }}>
        <View style={{ backgroundColor: INK.qrPaper, padding: px(10), borderRadius: px(8), marginRight: px(22) }}>
          <Svg width={px(118)} height={px(118)} viewBox="0 0 118 118">
            <Path d={qrPath(student.code, 118)} fill={INK.qrInk} />
          </Svg>
        </View>
        <View style={{ flex: 1, flexDirection: "column" }}>
          <Text style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: px(20), lineHeight: 1.15, color: INK.accent, marginBottom: px(8) }}>{TEXT.scanTitle}</Text>
          <Text style={{ fontSize: px(12), lineHeight: 1.45, color: INK.muted }}>{TEXT.scanBody}</Text>
        </View>
      </View>
    </Page>
  );
}

const ICONS = {
  phone: ["M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"],
  place: ["M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z", "M15 10a3 3 0 1 1-6 0a3 3 0 0 1 6 0z"],
  social: ["M22 2 11 13", "M22 2 15 22l-4-9-9-4z"],
};

function ContactRow({ icon, last, children }: { icon: keyof typeof ICONS; last: boolean; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: last ? 0 : px(14) }}>
      <Svg width={px(20)} height={px(20)} viewBox="0 0 24 24" style={{ marginRight: px(12) }}>
        {ICONS[icon].map((d) => (
          <Path key={d} d={d} fill="none" stroke={INK.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Back({ centre, logo }: { centre: CardCentre; logo: Buffer }) {
  const rows = [
    centre.phone ? { icon: "phone" as const, text: centre.phone } : null,
    centre.address ? { icon: "place" as const, text: centre.address } : null,
    centre.social ? { icon: "social" as const, text: centre.social } : null,
  ].filter((row) => row !== null);
  return (
    <Page size={CARD_SIZE} style={{ backgroundColor: INK.paper, color: INK.text, fontFamily: BODY, flexDirection: "column" }}>
      <Chrome side="back" />
      <View style={{ flexDirection: "row", justifyContent: "center", paddingTop: px(70), paddingRight: px(46), paddingLeft: px(36) }}>
        <Image src={logo} style={{ height: px(190), width: px(159.1) }} />
      </View>
      <View style={{ flexGrow: 1, flexDirection: "column", justifyContent: "center", paddingRight: px(46), paddingLeft: px(36) }}>
        <View style={{ width: px(64), height: px(5), backgroundColor: INK.accent, marginBottom: px(20) }} />
        <Text style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: px(20), lineHeight: 1.2, color: INK.text, marginBottom: px(8) }}>{TEXT.foundTitle}</Text>
        <Text style={{ fontSize: px(13), lineHeight: 1.5, color: INK.muted, marginBottom: px(24) }}>{TEXT.foundBody(centre.name)}</Text>
        {rows.map((row, index) => (
          <ContactRow key={row.icon} icon={row.icon} last={index === rows.length - 1}>
            {row.icon === "phone" ? (
              <Text style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: px(16), color: INK.accentSoft }}>{row.text}</Text>
            ) : (
              <Text style={{ fontSize: px(14), color: INK.text }}>{row.text}</Text>
            )}
          </ContactRow>
        ))}
      </View>
      <View style={{ height: px(84), backgroundColor: INK.panel, borderTopWidth: px(1), borderTopColor: INK.line, flexDirection: "row", alignItems: "center", paddingRight: px(46), paddingLeft: px(36) }}>
        <Text style={{ fontSize: px(12), lineHeight: 1.45, color: INK.muted }}>{TEXT.ownerOnly}</Text>
      </View>
    </Page>
  );
}

/** Two pages per student: the front, then the back. */
export function StudentCards({ students, centre, logo, title }: { students: CardStudent[]; centre: CardCentre; logo: Buffer; title: string }) {
  return (
    <Document title={title} author={centre.name}>
      {students.flatMap((student) => [
        <Front key={`${student.code}-front`} student={student} centre={centre} logo={logo} />,
        <Back key={`${student.code}-back`} centre={centre} logo={logo} />,
      ])}
    </Document>
  );
}
