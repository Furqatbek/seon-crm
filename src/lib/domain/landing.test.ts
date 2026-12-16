import { describe, expect, it } from "vitest";

import { displayPhone, isLandingHost, landingHosts, landingPhotoUrl, landingRoute, mapEmbedUrl, pickText } from "./landing";

const locales = ["uz", "ru", "en", "ko"];

describe("the website's addresses", () => {
  it("reads one host or several", () => {
    expect(landingHosts(undefined)).toEqual([]);
    expect(landingHosts(" Seontopik.uz , www.seontopik.uz ")).toEqual(["seontopik.uz", "www.seontopik.uz"]);
  });

  it("knows its own host, with any port unless one is named", () => {
    const hosts = landingHosts("seontopik.uz,localhost:3000");
    expect(isLandingHost("seontopik.uz", hosts)).toBe(true);
    expect(isLandingHost("SEONTOPIK.UZ:443", hosts)).toBe(true);
    expect(isLandingHost("localhost:3000", hosts)).toBe(true);
    expect(isLandingHost("localhost:3001", hosts)).toBe(false);
    expect(isLandingHost("crm.seontopik.uz", hosts)).toBe(false);
    expect(isLandingHost(null, hosts)).toBe(false);
    expect(isLandingHost("seontopik.uz", [])).toBe(false);
  });

  it("serves the page and the privacy policy, and nothing else", () => {
    expect(landingRoute("/", locales)).toEqual({ page: "home", locale: null });
    expect(landingRoute("/ru", locales)).toEqual({ page: "home", locale: "ru" });
    expect(landingRoute("/ru/", locales)).toEqual({ page: "home", locale: "ru" });
    expect(landingRoute("/privacy", locales)).toEqual({ page: "privacy", locale: null });
    expect(landingRoute("/ko/privacy", locales)).toEqual({ page: "privacy", locale: "ko" });
    for (const path of ["/uz/students", "/sign-in", "/uz/sign-in", "/uz/settings", "/de", "/uz/privacy/more", "/api/x"]) {
      expect(landingRoute(path, locales), path).toBeNull();
    }
  });
});

describe("the website's content", () => {
  it("shows a text in the visitor's language, or the first one written", () => {
    expect(pickText({ uz: "Salom", ru: "Привет" }, "ru")).toBe("Привет");
    expect(pickText({ uz: "Salom", ru: " " }, "ru")).toBe("Salom");
    expect(pickText({ en: "Hello" }, "ko")).toBe("Hello");
    expect(pickText({}, "uz")).toBe("");
    expect(pickText(null, "uz")).toBe("");
  });

  it("writes a phone the way people read it", () => {
    expect(displayPhone("+998901234567")).toBe("+998 90 123 45 67");
    expect(displayPhone("12345")).toBe("12345");
  });

  it("frames the map around the pin", () => {
    const url = mapEmbedUrl(41.311081, 69.240562);
    expect(url).toContain("marker=41.311081,69.240562");
    expect(decodeURIComponent(url)).toContain("bbox=69.236562,41.309081,69.244562,41.313081");
  });

  it("addresses a photo in the public bucket", () => {
    expect(landingPhotoUrl("https://abc.supabase.co/", "a b.jpg")).toBe("https://abc.supabase.co/storage/v1/object/public/landing-photos/a%20b.jpg");
  });
});
