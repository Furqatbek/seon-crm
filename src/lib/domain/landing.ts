// The centre's website: which requests are its pages, and the small pieces of
// its content that are worked out rather than typed.
// docs/SPEC.md → "Landing page".

export const LANDING_LANGUAGES = ["uz", "ru", "en", "ko"] as const;
export type LandingLanguage = (typeof LANDING_LANGUAGES)[number];
export type Localized = Partial<Record<LandingLanguage, string>>;

/** The addresses the website answers on: LANDING_HOST, several separated by commas. */
export function landingHosts(value: string | undefined | null): string[] {
  return (value ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

/** Whether `host` (a request's Host header) is one of `hosts`. A port in the setting must match; without one any port does. */
export function isLandingHost(host: string | undefined | null, hosts: readonly string[]): boolean {
  const name = host?.trim().toLowerCase();
  if (!name) return false;
  return hosts.some((candidate) => name === candidate || (!candidate.includes(":") && name.split(":")[0] === candidate));
}

export type LandingRoute = { page: "home" | "privacy"; locale: string | null };

/**
 * What a path means on the website's address: "/" and "/<locale>" are the
 * page, "/privacy" and "/<locale>/privacy" the policy. Anything else is not
 * the website's.
 */
export function landingRoute(pathname: string, locales: readonly string[]): LandingRoute | null {
  const parts = pathname.split("/").filter(Boolean);
  const locale = parts.length > 0 && locales.includes(parts[0]) ? parts[0] : null;
  const rest = locale ? parts.slice(1) : parts;
  if (rest.length === 0) return { page: "home", locale };
  if (rest.length === 1 && rest[0] === "privacy") return { page: "privacy", locale };
  return null;
}

/** A text in the visitor's language, or in the first language that has one. */
export function pickText(text: Localized | null | undefined, language: LandingLanguage): string {
  if (!text) return "";
  for (const code of [language, "uz", "ru", "en", "ko"] as const) {
    const value = text[code]?.trim();
    if (value) return value;
  }
  return "";
}

/** "+998 90 123 45 67" from "+998901234567". */
export function displayPhone(phone: string): string {
  const match = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+998 ${match[1]} ${match[2]} ${match[3]} ${match[4]}` : phone;
}

/** An OpenStreetMap frame around the centre, with a pin on it. */
export function mapEmbedUrl(latitude: number, longitude: number): string {
  const span = 0.004;
  const fixed = (value: number) => value.toFixed(6);
  const box = [longitude - span, latitude - span / 2, longitude + span, latitude + span / 2].map(fixed).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${fixed(latitude)},${fixed(longitude)}`;
}

/** The same place as a link that opens a maps app. */
export function mapLinkUrl(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/?mlat=${latitude.toFixed(6)}&mlon=${longitude.toFixed(6)}#map=17/${latitude.toFixed(6)}/${longitude.toFixed(6)}`;
}

/** A photo's public address in the landing-photos bucket. */
export function landingPhotoUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/landing-photos/${encodeURIComponent(path)}`;
}
