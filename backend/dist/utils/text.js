"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeRegex = exports.truncateText = exports.stripHtml = exports.normalize = void 0;
/**
 * Normalizes text for skill and keyword matching.
 * Lowercases, replaces non-alphanumeric characters (keeping + and #) with single spaces,
 * collapses whitespace, and pads with leading and trailing spaces.
 */
const normalize = (text) => {
    if (!text)
        return " ";
    const cleaned = text
        .toLowerCase()
        .replace(/[^a-z0-9+#]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    return ` ${cleaned} `;
};
exports.normalize = normalize;
/**
 * Strips HTML tags and unescapes common HTML entities into plain text.
 */
const stripHtml = (html) => {
    if (!html)
        return "";
    return html
        .replace(/<br\s*[\/]?>/gi, "\n")
        .replace(/<\/(p|div|h[1-6])>/gi, "\n\n")
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<\/(li|ul|ol)>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n[ \t]+/g, "\n")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
};
exports.stripHtml = stripHtml;
/**
 * Truncates text to a maximum character count.
 */
const truncateText = (text, maxLength) => {
    if (!text || text.length <= maxLength)
        return text || "";
    return text.substring(0, maxLength).trim();
};
exports.truncateText = truncateText;
/**
 * Escapes special regex characters in a search string.
 */
const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};
exports.escapeRegex = escapeRegex;
