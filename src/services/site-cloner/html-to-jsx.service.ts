import * as cheerio from "cheerio";
import * as ts from "typescript";

export interface HtmlToJsxResult {
  jsx: string;
  extractedStyles: string[];
  usedFallback: boolean;
}

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const BOOLEAN_ATTRS = new Set([
  "allowFullScreen",
  "async",
  "autoFocus",
  "autoPlay",
  "controls",
  "default",
  "defer",
  "disabled",
  "formNoValidate",
  "hidden",
  "isMap",
  "itemScope",
  "loop",
  "multiple",
  "muted",
  "noModule",
  "noValidate",
  "open",
  "playsInline",
  "readOnly",
  "required",
  "reversed",
  "scoped",
  "seamless",
  "spellCheck",
  "trueSpeed",
]);

const NUMERIC_ATTRS = new Set([
  "tabIndex",
  "colSpan",
  "rowSpan",
  "maxLength",
  "minLength",
  "rows",
  "cols",
  "start",
  "span",
  "size",
]);

const ATTR_MAP: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  autoplay: "autoPlay",
  novalidate: "noValidate",
  formnovalidate: "formNoValidate",
  readonly: "readOnly",
  colspan: "colSpan",
  rowspan: "rowSpan",
  contenteditable: "contentEditable",
  crossorigin: "crossOrigin",
  enctype: "encType",
  maxlength: "maxLength",
  minlength: "minLength",
  srcset: "srcSet",
  usemap: "useMap",
  ismap: "isMap",
  frameborder: "frameBorder",
  allowfullscreen: "allowFullScreen",
  fetchpriority: "fetchPriority",
  referrerpolicy: "referrerPolicy",
  playsinline: "playsInline",
  spellcheck: "spellCheck",
  inputmode: "inputMode",
  enterkeyhint: "enterKeyHint",
  datetime: "dateTime",
  accesskey: "accessKey",
  charset: "charSet",
  httpEquiv: "httpEquiv",
  "http-equiv": "httpEquiv",
  acceptcharset: "acceptCharset",
  "accept-charset": "acceptCharset",
  nomodule: "noModule",
  // SVG attributes
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  spreadmethod: "spreadMethod",
  patternunits: "patternUnits",
  patterntransform: "patternTransform",
  patterncontentunits: "patternContentUnits",
  clippathunits: "clipPathUnits",
  maskunits: "maskUnits",
  maskcontentunits: "maskContentUnits",
  filterunits: "filterUnits",
  primitiveunits: "primitiveUnits",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-miterlimit": "strokeMiterlimit",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-opacity": "strokeOpacity",
  "fill-rule": "fillRule",
  "fill-opacity": "fillOpacity",
  "clip-rule": "clipRule",
  "clip-path": "clipPath",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "flood-color": "floodColor",
  "flood-opacity": "floodOpacity",
  "lighting-color": "lightingColor",
  "color-interpolation": "colorInterpolation",
  "color-interpolation-filters": "colorInterpolationFilters",
  "text-anchor": "textAnchor",
  "dominant-baseline": "dominantBaseline",
  "alignment-baseline": "alignmentBaseline",
  "baseline-shift": "baselineShift",
  "font-size": "fontSize",
  "font-family": "fontFamily",
  "font-weight": "fontWeight",
  "font-style": "fontStyle",
  "letter-spacing": "letterSpacing",
  "word-spacing": "wordSpacing",
  "text-decoration": "textDecoration",
  "marker-start": "markerStart",
  "marker-mid": "markerMid",
  "marker-end": "markerEnd",
  "shape-rendering": "shapeRendering",
  "image-rendering": "imageRendering",
  "pointer-events": "pointerEvents",
  "vector-effect": "vectorEffect",
  "paint-order": "paintOrder",
  "xmlns:xlink": "xmlnsXlink",
  "xlink:href": "xlinkHref",
  "xlink:title": "xlinkTitle",
  "xml:space": "xmlSpace",
  "xml:lang": "xmlLang",
  // Microdata
  itemprop: "itemProp",
  itemscope: "itemScope",
  itemtype: "itemType",
  itemid: "itemID",
  itemref: "itemRef",
};

export class HtmlToJsxService {
  /**
   * Converts a CSS style string (e.g. "color: red; font-size: 14px;")
   * into a valid React JSX style object expression string.
   */
  public static styleStringToJsx(styleStr: string): string {
    if (!styleStr || !styleStr.trim()) return "{{}}";

    const declarations = styleStr.split(";").filter((d) => d.includes(":"));
    const styleObj: Record<string, string> = {};
    let needsCssPropertiesCast = false;

    for (const decl of declarations) {
      const colonIdx = decl.indexOf(":");
      if (colonIdx === -1) continue;

      const rawProp = decl.slice(0, colonIdx).trim();
      const val = decl.slice(colonIdx + 1).trim();
      if (!rawProp || !val) continue;

      // Skip malformed CSS keys
      if (!/^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(rawProp)) continue;

      if (rawProp.startsWith("--")) {
        styleObj[rawProp] = val;
        needsCssPropertiesCast = true;
        continue;
      }

      let camelProp: string;
      if (rawProp.startsWith("-ms-")) {
        camelProp = "ms" + rawProp.slice(4).replace(/-([a-z])/g, (_, l) => l.toUpperCase());
      } else if (rawProp.startsWith("-webkit-") || rawProp.startsWith("-moz-") || rawProp.startsWith("-o-")) {
        const withoutLeadingDash = rawProp.slice(1);
        camelProp = withoutLeadingDash.charAt(0).toUpperCase() +
          withoutLeadingDash.slice(1).replace(/-([a-z])/g, (_, l) => l.toUpperCase());
      } else {
        camelProp = rawProp.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      }

      styleObj[camelProp] = val;
    }

    const entries = Object.entries(styleObj);
    if (entries.length === 0) return "{{}}";

    const pairs = entries
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(", ");

    return needsCssPropertiesCast
      ? `{{ ${pairs} } as React.CSSProperties}`
      : `{{ ${pairs} }}`;
  }

  private static escapeJsxText(text: string): string {
    return text
      .replace(/\{/g, "{'{'}")
      .replace(/\}/g, "{'}'}")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  private static formatAttrValue(val: string): string {
    return JSON.stringify(val);
  }

  private static serializeNode($: cheerio.CheerioAPI, node: any, extractedStyles: string[]): string {
    if (!node) return "";

    if (node.type === "comment" || node.type === "directive") {
      return "";
    }

    if (node.type === "text") {
      const raw = node.data || "";
      if (!raw.trim()) {
        // Preserve single space between inline elements
        return raw.includes(" ") || raw.includes("\n") ? " " : "";
      }
      return this.escapeJsxText(raw);
    }

    if (node.type === "style") {
      const cssText = $(node).text();
      if (cssText && cssText.trim()) {
        extractedStyles.push(cssText.trim());
      }
      return "";
    }

    if (node.type === "script") {
      return "";
    }

    if (node.type !== "tag") {
      return "";
    }

    const tagName = (node.tagName || node.name || "").toLowerCase();
    if (!tagName || !/^[a-z][a-z0-9-]*$/.test(tagName)) {
      return "";
    }

    // Strip embedded <style>, <script>, <noscript> tags
    if (tagName === "style") {
      const cssText = $(node).text();
      if (cssText && cssText.trim()) {
        extractedStyles.push(cssText.trim());
      }
      return "";
    }
    if (tagName === "script" || tagName === "noscript") {
      return "";
    }

    const attribs: Record<string, string> = node.attribs || {};
    const jsxAttrs: string[] = [];
    const seenAttrs = new Set<string>();

    for (const [rawKey, rawVal] of Object.entries(attribs)) {
      const lowerKey = rawKey.toLowerCase();

      // Drop inline string event handlers (onclick, onload, etc.) - they break React & TS
      if (/^on[a-z]+$/i.test(lowerKey)) continue;

      // Drop invalid attribute names (Vue/Alpine @click, :class, etc.)
      let mappedKey = ATTR_MAP[lowerKey] || rawKey;
      if (lowerKey === "selected" && tagName === "option") {
        // React warns/errors on <option selected>
        continue;
      }

      if (lowerKey === "checked" && tagName === "input") {
        mappedKey = "defaultChecked";
      } else if (lowerKey === "value" && (tagName === "input" || tagName === "textarea" || tagName === "select")) {
        mappedKey = "defaultValue";
      }

      // Only allow valid JSX attribute identifiers
      if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(mappedKey)) {
        continue;
      }

      // data-* and aria-* stay lowercase
      if (lowerKey.startsWith("data-") || lowerKey.startsWith("aria-")) {
        mappedKey = lowerKey;
      }

      if (seenAttrs.has(mappedKey)) continue;
      seenAttrs.add(mappedKey);

      const valStr = typeof rawVal === "string" ? rawVal : String(rawVal ?? "");

      if (mappedKey === "style") {
        const styleExpr = this.styleStringToJsx(valStr);
        if (styleExpr !== "{{}}") {
          jsxAttrs.push(`style=${styleExpr}`);
        }
        continue;
      }

      if (mappedKey === "defaultChecked") {
        const isChecked = valStr === "" || valStr.toLowerCase() === "checked" || valStr.toLowerCase() === "true";
        jsxAttrs.push(`defaultChecked={${isChecked}}`);
        continue;
      }

      if (BOOLEAN_ATTRS.has(mappedKey)) {
        if (valStr.toLowerCase() === "false") {
          jsxAttrs.push(`${mappedKey}={false}`);
        } else {
          jsxAttrs.push(`${mappedKey}={true}`);
        }
        continue;
      }

      if (NUMERIC_ATTRS.has(mappedKey)) {
        const parsed = parseInt(valStr, 10);
        if (!Number.isNaN(parsed)) {
          jsxAttrs.push(`${mappedKey}={${parsed}}`);
        }
        continue;
      }

      // Special cases for common non-string React props
      if (mappedKey === "crossOrigin" && valStr === "") {
        jsxAttrs.push(`crossOrigin="anonymous"`);
        continue;
      }

      jsxAttrs.push(`${mappedKey}=${this.formatAttrValue(valStr)}`);
    }

    // Add suppressHydrationWarning on elements that might be touched by client scripts
    const attrString = jsxAttrs.length > 0 ? " " + jsxAttrs.join(" ") : "";

    if (VOID_TAGS.has(tagName)) {
      return `<${tagName}${attrString} />`;
    }

    // Special handling for <textarea>: children must be defaultValue or text, never raw HTML
    if (tagName === "textarea") {
      const innerText = $(node).text();
      if (innerText && !seenAttrs.has("defaultValue")) {
        return `<textarea${attrString} defaultValue=${JSON.stringify(innerText)} />`;
      }
      return `<textarea${attrString} />`;
    }

    const children = (node.children || [])
      .map((child: any) => this.serializeNode($, child, extractedStyles))
      .join("");

    return `<${tagName}${attrString}>${children}</${tagName}>`;
  }

  /**
   * Validates that a JSX expression string parses cleanly with the TypeScript compiler.
   */
  private static isValidTsx(jsxExpression: string): boolean {
    const testCode = `import React from "react";\nexport function TestComponent() {\n  return (\n    ${jsxExpression}\n  );\n}\n`;
    const result = ts.transpileModule(testCode, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
      reportDiagnostics: true,
    });
    return !result.diagnostics || result.diagnostics.length === 0;
  }

  /**
   * Converts raw HTML markup into 100% syntactically valid React JSX,
   * extracting inline <style> blocks and guaranteeing zero compile errors.
   */
  public static convertWithStyles(html: string): HtmlToJsxResult {
    if (!html || !html.trim()) {
      return { jsx: "<></>", extractedStyles: [], usedFallback: false };
    }

    const extractedStyles: string[] = [];

    try {
      const $ = cheerio.load(html, { xmlMode: false }, false);
      const rootNodes = $.root().contents().toArray();
      const parts = rootNodes
        .map((n) => this.serializeNode($, n, extractedStyles))
        .filter((s) => s.trim().length > 0);

      let jsx = "";
      if (parts.length === 0) {
        jsx = "<></>";
      } else if (parts.length === 1 && parts[0].trim().startsWith("<")) {
        jsx = parts[0].trim();
      } else {
        jsx = `<>\n      ${parts.join("\n      ")}\n    </>`;
      }

      if (this.isValidTsx(jsx)) {
        return { jsx, extractedStyles, usedFallback: false };
      }
    } catch (err) {
      console.warn("[HtmlToJsxService] Cheerio AST conversion failed, using safe fallback:", err);
    }

    // Safe Fallback: guaranteed 0% chance of JSX/TSX compile error on any malformed website
    const sanitizedHtml = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, (match) => {
        const inner = match.replace(/^<style[^>]*>/i, "").replace(/<\/style>$/i, "").trim();
        if (inner) extractedStyles.push(inner);
        return "";
      });

    return {
      jsx: `<div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: ${JSON.stringify(sanitizedHtml)} }} />`,
      extractedStyles,
      usedFallback: true,
    };
  }

  /**
   * Backwards-compatible helper returning only the JSX string.
   */
  public static convert(html: string): string {
    return this.convertWithStyles(html).jsx;
  }
}
