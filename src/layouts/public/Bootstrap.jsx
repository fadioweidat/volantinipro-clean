import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { C, F, x, w, j, T, z, R } from "../../lib/constants.js";
import { BOOTSTRAP_RUNTIME_CSS } from "./bootstrapLayoutCss.js";

export function Bootstrap() {
  useEffect(() => {
    if (!document.getElementById("vp-f")) {
      const l = document.createElement("link");
      l.id = "vp-f";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";
      document.head.appendChild(l);
    }
    if (!document.getElementById("vp-css")) {
      const s = document.createElement("style");
      s.id = "vp-css";
      s.textContent = BOOTSTRAP_RUNTIME_CSS;
      document.head.appendChild(s);
    }
    // Do not change the existing runtime cascade: remove the temporary
    // initial layout only after the normal Bootstrap stylesheet is present.
    document.querySelector("style[data-vp-snapshot-layout]")?.remove();
  }, []);
  return null;
}
