"use client";

import { useEffect, useRef } from "react";

import { EMBED_MESSAGE } from "@/lib/forms/url";

/**
 * The CRM's own lead form, shown inside the website. The form lives on the
 * forms address and tells this page its height, so the frame fits it.
 */
export function LandingForm({ baseUrl, slug, language, title }: { baseUrl: string; slug: string; language: string | null; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; slug?: unknown; height?: unknown } | null;
      if (event.origin !== baseUrl || !data || data.type !== EMBED_MESSAGE || data.slug !== slug) return;
      if (typeof data.height === "number" && frame.current) frame.current.style.height = `${Math.ceil(data.height)}px`;
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [baseUrl, slug]);

  const query = new URLSearchParams({ embed: "1" });
  if (language) query.set("lang", language);
  return <iframe ref={frame} src={`${baseUrl}/${slug}?${query.toString()}`} title={title} loading="lazy" className="block h-[720px] w-full border-0" />;
}
