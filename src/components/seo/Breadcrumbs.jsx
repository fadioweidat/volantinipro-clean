import React from "react";
import PublicNavLink from "../common/PublicNavLink.jsx";
import { C, F } from "../../lib/constants.js";
import { breadcrumbTrail } from "../../lib/seo/breadcrumbs.js";

// Breadcrumb visibile (2026-12-18): stessa fonte del JSON-LD BreadcrumbList
// (src/lib/seo/breadcrumbs.js). L'ultima voce e' la pagina corrente, non un link.
export default function Breadcrumbs({ page, onNav }) {
  const trail = breadcrumbTrail(page);
  if (!trail) return null;
  const linkStyle = { color: "#94A3B8", fontWeight: 600 };
  return (
    <nav aria-label="Breadcrumb" data-testid="breadcrumbs" style={{ fontFamily: F.sans, fontSize: 13, marginBottom: 18 }}>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {trail.map((crumb, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={crumb.href} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {last
                ? <span aria-current="page" style={{ color: C.white, fontWeight: 700 }}>{crumb.name}</span>
                : <PublicNavLink href={crumb.href} onClick={() => onNav?.(crumb.page)} style={linkStyle}>{crumb.name}</PublicNavLink>}
              {!last && <span aria-hidden="true" style={{ color: "#64748B" }}>›</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
