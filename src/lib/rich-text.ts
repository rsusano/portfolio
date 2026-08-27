/**
 * Rich text is stored as a tiny subset of HTML: bold, italic and line breaks.
 *
 * Only the authenticated admin can write these fields, but everything is still
 * filtered through a whitelist on both save and render so a stray paste (or a
 * compromised session) can't inject markup or scripts into the homepage.
 */

const ALLOWED_TAGS = new Set(["strong", "b", "em", "i", "br"]);

export function sanitizeRichText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-zA-Z0-9-]+)[^>]*>/g, (match, rawTag: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      return match.startsWith("</") ? `</${tag}>` : `<${tag}>`;
    })
    .trim();
}

/** Strip formatting entirely — used for previews and plain-text contexts. */
export function richTextToPlain(html: string): string {
  return sanitizeRichText(html)
    .replace(/<br>/g, " ")
    .replace(/<\/?[a-z]+>/g, "")
    .trim();
}
