import { SITE_URL, getRouteMetadata } from '../../lib/seo/routePolicy.js';
import React, { useEffect } from "react";
import { services } from "../../components/home/ServicesSection.jsx";
import { getPageJsonLd, homeServicesJsonLd } from "../../lib/seo/structuredData.js";

// TICKET — SEO TECNICO + GOOGLE + AI SEARCH: title/description/canonical/OG/
// Twitter/robots per pagina. Il JSON-LD viene da src/lib/seo/structuredData.js,
// la stessa funzione che il prerender scrive nell'HTML iniziale
// (scripts/prerender-seo.mjs): qui si aggiorna solo dopo la navigazione SPA.

/** Blocchi JSON-LD della pagina (anche per il prerender, via seo-render.jsx). */
export function pageJsonLd(page) {
  return getPageJsonLd(page, { homeServices: page === "home" ? homeServicesJsonLd(services) : null });
}

function setMeta(selector, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    const match = selector.match(/\[(name|property)="([^"]+)"\]/);
    if (match) el.setAttribute(match[1], match[2]);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setJsonLd(id, data) {
  let el = document.head.querySelector(`script[data-seo-jsonld="${id}"]`);
  if (data == null) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("script");
    el.type = "application/ld+json";
    el.setAttribute("data-seo-jsonld", id);
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify({ "@context": "https://schema.org", ...data });
}

export function SeoMeta({ page }) {
  useEffect(() => {
    const metadata = getRouteMetadata(window.location.pathname);
    const { title, description } = metadata;
    const siteUrl = SITE_URL;
    const canonicalUrl = metadata.canonical;

    document.title = title;
    setMeta('meta[name="description"]', "content", description);
    if (canonicalUrl) setLink("canonical", canonicalUrl);
    else document.head.querySelector('link[rel="canonical"]')?.remove();

    setMeta('meta[property="og:site_name"]', "content", "VolantiniPro");
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:type"]', "content", "website");
    setMeta('meta[property="og:url"]', "content", canonicalUrl || `${siteUrl}${window.location.pathname}`);
    setMeta('meta[property="og:locale"]', "content", "it_IT");

    // Immagine social 1200x630 (public/og-default.png), uguale su tutte le pagine pubbliche.
    setMeta('meta[property="og:image"]', "content", `${siteUrl}/og-default.png`);
    setMeta('meta[name="twitter:card"]', "content", "summary_large_image");
    setMeta('meta[name="twitter:image"]', "content", `${siteUrl}/og-default.png`);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);

    setMeta('meta[name="robots"]', "content", metadata.robots);

    for (const [id, data] of Object.entries(pageJsonLd(page))) setJsonLd(id, data);
  }, [page]);
  return null;
}
