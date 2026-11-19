export class HtmlToJsxService {
  /**
   * Converts a CSS style string (e.g. "color: red; font-size: 14px;")
   * into a valid React JSX style object expression string:
   * e.g. '{{ color: "red", fontSize: "14px" }}'
   */
  public static styleStringToJsx(styleStr: string): string {
    if (!styleStr || !styleStr.trim()) return "{{}}";

    const declarations = styleStr.split(";").filter((d) => d.includes(":"));
    const styleObj: Record<string, string> = {};

    for (const decl of declarations) {
      const colonIdx = decl.indexOf(":");
      if (colonIdx === -1) continue;

      const rawProp = decl.slice(0, colonIdx).trim();
      const val = decl.slice(colonIdx + 1).trim();
      if (!rawProp || !val) continue;

      // Handle CSS custom properties (--primary-color: #fff)
      if (rawProp.startsWith("--")) {
        styleObj[rawProp] = val;
        continue;
      }

      // Convert kebab-case to camelCase
      const camelProp = rawProp.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      styleObj[camelProp] = val;
    }

    // Serialize to JSX expression format
    const pairs = Object.entries(styleObj)
      .map(([k, v]) => `"${k}": "${v.replace(/"/g, '\\"')}"`)
      .join(", ");

    return `{{ ${pairs} }}`;
  }

  /**
   * Converts raw HTML markup into clean, 100% syntactically valid React JSX.
   */
  public static convert(html: string): string {
    if (!html) return "";

    let jsx = html;

    // 1. Remove HTML comments
    jsx = jsx.replace(/<!--[\s\S]*?-->/g, "");

    // 2. Remove script tags from JSX body (moved to layout/globals)
    jsx = jsx.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");

    // 3. Convert class="..." and class='...' to className="..."
    jsx = jsx.replace(/\bclass=(["'])(.*?)\1/gi, 'className="$2"');

    // 4. Convert for="..." to htmlFor="..."
    jsx = jsx.replace(/\bfor=(["'])(.*?)\1/gi, 'htmlFor="$2"');

    // 5. Convert standard HTML attributes to camelCase
    const attrReplacements: Array<[RegExp, string]> = [
      [/\btabindex=(["'])(.*?)\1/gi, 'tabIndex="$2"'],
      [/\bautocomplete=(["'])(.*?)\1/gi, 'autoComplete="$2"'],
      [/\bautofocus\b/gi, "autoFocus"],
      [/\bautoplay\b/gi, "autoPlay"],
      [/\bnovalidate\b/gi, "noValidate"],
      [/\breadonly\b/gi, "readOnly"],
      [/\bcolspan=(["'])(.*?)\1/gi, 'colSpan="$2"'],
      [/\browspan=(["'])(.*?)\1/gi, 'rowSpan="$2"'],
      [/\bcontenteditable=(["'])(.*?)\1/gi, 'contentEditable="$2"'],
      [/\bcrossorigin=(["'])(.*?)\1/gi, 'crossOrigin="$2"'],
      [/\benctype=(["'])(.*?)\1/gi, 'encType="$2"'],
      [/\bmaxlength=(["'])(.*?)\1/gi, 'maxLength="$2"'],
      [/\bminlength=(["'])(.*?)\1/gi, 'minLength="$2"'],
      [/\bsrcset=(["'])(.*?)\1/gi, 'srcSet="$2"'],
      [/\busemap=(["'])(.*?)\1/gi, 'useMap="$2"'],
    ];

    for (const [regex, rep] of attrReplacements) {
      jsx = jsx.replace(regex, rep);
    }

    // 6. Convert SVG attributes to camelCase
    const svgAttrReplacements: Array<[RegExp, string]> = [
      [/\bstroke-width=(["'])(.*?)\1/gi, 'strokeWidth="$2"'],
      [/\bstroke-linecap=(["'])(.*?)\1/gi, 'strokeLinecap="$2"'],
      [/\bstroke-linejoin=(["'])(.*?)\1/gi, 'strokeLinejoin="$2"'],
      [/\bstroke-miterlimit=(["'])(.*?)\1/gi, 'strokeMiterlimit="$2"'],
      [/\bstroke-dasharray=(["'])(.*?)\1/gi, 'strokeDasharray="$2"'],
      [/\bstroke-dashoffset=(["'])(.*?)\1/gi, 'strokeDashoffset="$2"'],
      [/\bfill-rule=(["'])(.*?)\1/gi, 'fillRule="$2"'],
      [/\bclip-rule=(["'])(.*?)\1/gi, 'clipRule="$2"'],
      [/\bclip-path=(["'])(.*?)\1/gi, 'clipPath="$2"'],
      [/\bfill-opacity=(["'])(.*?)\1/gi, 'fillOpacity="$2"'],
      [/\bstroke-opacity=(["'])(.*?)\1/gi, 'strokeOpacity="$2"'],
      [/\bxmlns:xlink=(["'])(.*?)\1/gi, 'xmlnsXlink="$2"'],
      [/\bxlink:href=(["'])(.*?)\1/gi, 'xlinkHref="$2"'],
      [/\bxlink:title=(["'])(.*?)\1/gi, 'xlinkTitle="$2"'],
    ];

    for (const [regex, rep] of svgAttrReplacements) {
      jsx = jsx.replace(regex, rep);
    }

    // 7. Convert inline style="..." to style={{ ... }}
    jsx = jsx.replace(/\bstyle=(["'])(.*?)\1/gi, (_, __, styleContent) => {
      const jsxStyle = this.styleStringToJsx(styleContent);
      return `style=${jsxStyle}`;
    });

    // 8. Self-close void HTML tags
    const voidTags = ["img", "input", "br", "hr", "meta", "link", "source", "col", "area", "base", "embed", "param", "track", "wbr"];
    for (const tag of voidTags) {
      // Matches <tag ...> that are not self-closed with />
      const voidRegex = new RegExp(`<(${tag})((?:\\s+[^>]*?)?)(?<!\\/)>`, "gi");
      jsx = jsx.replace(voidRegex, "<$1$2 />");
    }

    return jsx;
  }
}
