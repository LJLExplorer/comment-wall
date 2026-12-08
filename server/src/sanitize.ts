import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = ['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'ul', 'ol', 'li', 'br', 'p', 'div'];

/** 服务端富文本白名单清洗（防 XSS）。 */
export function cleanHtml(input: string): string {
  return sanitizeHtml(input ?? '', {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
    enforceHtmlBoundary: false,
  }).slice(0, 4000);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** 提取纯文本，用于长度校验与情绪分析。 */
export function plainText(html: string): string {
  const stripped = sanitizeHtml(html ?? '', { allowedTags: [], allowedAttributes: {} });
  return decodeEntities(stripped).replace(/\s+/g, ' ').trim();
}
