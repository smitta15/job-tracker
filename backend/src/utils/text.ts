/**
 * Normalizes text for skill and keyword matching.
 * Lowercases, replaces non-alphanumeric characters (keeping + and #) with single spaces,
 * collapses whitespace, and pads with leading and trailing spaces.
 */
export const normalize = (text: string): string => {
  if (!text) return " ";
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9+#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ` ${cleaned} `;
};

/**
 * Strips HTML tags and unescapes common HTML entities into plain text.
 */
export const stripHtml = (html: string): string => {
  if (!html) return "";
  return html
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Truncates text to a maximum character count.
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (!text || text.length <= maxLength) return text || "";
  return text.substring(0, maxLength).trim();
};

/**
 * Escapes special regex characters in a search string.
 */
export const escapeRegex = (text: string): string => {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};
