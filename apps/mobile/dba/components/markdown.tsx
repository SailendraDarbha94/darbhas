import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { FONTS, fontFor } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { FLEURON } from '@/lib/types';

export type MarkdownProps = {
  body: string;
  /** Explicit face for every span (legacy); otherwise the face follows `lang` and weight. */
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  /** Body text; defaults to the app theme. Pass the writer's palette on their pages. */
  color?: string;
  /** Stage directions, quotes, captions. */
  mutedColor?: string;
  /** Links, list markers, the quote hairline and the ❦ divider. */
  accent?: string;
  /** "te" switches to the Telugu face. */
  lang?: string;
};

/* ------------------------------------------------------------------ */
/* Blocks                                                              */
/* ------------------------------------------------------------------ */

type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'rule' }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'image'; alt: string; url: string };

const HEADING_RE = /^(#{1,3})\s+(.+)$/;
const RULE_RE = /^(?:-{3,}|\*{3,}|_{3,})\s*$/;
const IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/;
const QUOTE_RE = /^>\s?(.*)$/;
const BULLET_RE = /^\s*[-*+]\s+(.+)$/;
const NUMBERED_RE = /^\s*(\d{1,3})[.)]\s+(.+)$/;

/** Accept whatever the API hands us: arrays joined, anything else stringified. */
function coerce(body: unknown): string {
  if (typeof body === 'string') return body;
  if (Array.isArray(body)) return body.map((b) => (typeof b === 'string' ? b : String(b ?? ''))).join('\n');
  if (body == null) return '';
  return String(body);
}

export function parseBlocks(input: unknown): Block[] {
  const text = coerce(input).replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  let quote: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;

  const flushPara = () => {
    if (para.length) blocks.push({ kind: 'paragraph', text: para.join('\n') });
    para = [];
  };
  const flushQuote = () => {
    if (quote.length) blocks.push({ kind: 'quote', text: quote.join('\n') });
    quote = [];
  };
  const flushList = () => {
    if (list) blocks.push({ kind: 'list', ...list });
    list = null;
  };
  const flushAll = () => {
    flushPara();
    flushQuote();
    flushList();
  };

  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const trimmed = line.trim();
    if (!trimmed) {
      flushAll();
      continue;
    }

    let m = HEADING_RE.exec(trimmed);
    if (m) {
      flushAll();
      blocks.push({ kind: 'heading', level: m[1].length as 1 | 2 | 3, text: m[2].trim() });
      continue;
    }
    if (RULE_RE.test(trimmed)) {
      flushAll();
      blocks.push({ kind: 'rule' });
      continue;
    }
    m = IMAGE_LINE_RE.exec(trimmed);
    if (m) {
      flushAll();
      blocks.push({ kind: 'image', alt: m[1], url: m[2] });
      continue;
    }
    m = QUOTE_RE.exec(line);
    if (m) {
      flushPara();
      flushList();
      quote.push(m[1]);
      continue;
    }
    m = BULLET_RE.exec(line);
    if (m) {
      flushPara();
      flushQuote();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, start: 1, items: [] };
      }
      list.items.push(m[1]);
      continue;
    }
    m = NUMBERED_RE.exec(line);
    if (m) {
      flushPara();
      flushQuote();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, start: Number(m[1]) || 1, items: [] };
      }
      list.items.push(m[2]);
      continue;
    }
    // Lazy continuation: an unmarked line right after a list item or a quote belongs to it.
    if (list) {
      list.items[list.items.length - 1] += `\n${trimmed}`;
      continue;
    }
    if (quote.length) {
      quote.push(trimmed);
      continue;
    }
    para.push(line);
  }
  flushAll();
  return blocks;
}

/* ------------------------------------------------------------------ */
/* Inline spans                                                        */
/* ------------------------------------------------------------------ */

interface Flags {
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  href?: string;
}

interface Span extends Flags {
  text: string;
}

const LINK_RE = /^\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/;
const INLINE_IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!>|~]/;
const WORD = /[A-Za-z0-9ఀ-౿]/;

function tokenize(src: string, flags: Flags, out: Span[]): void {
  let i = 0;
  let buf = '';
  const push = () => {
    if (buf) out.push({ text: buf, ...flags });
    buf = '';
  };

  while (i < src.length) {
    const ch = src[i];

    if (ch === '\\' && i + 1 < src.length && ESCAPABLE.test(src[i + 1])) {
      buf += src[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      const end = src.indexOf('`', i + 1);
      if (end > i + 1) {
        push();
        out.push({ text: src.slice(i + 1, end), ...flags, code: true });
        i = end + 1;
        continue;
      }
    }

    if (ch === '!' && src[i + 1] === '[') {
      const m = INLINE_IMAGE_RE.exec(src.slice(i));
      if (m) {
        // An image mid-sentence becomes a link to it; standalone images are blocks.
        push();
        out.push({ text: m[1] || 'image', ...flags, href: m[2] });
        i += m[0].length;
        continue;
      }
    }

    if (ch === '[') {
      const m = LINK_RE.exec(src.slice(i));
      if (m) {
        push();
        tokenize(m[1], { ...flags, href: m[2] }, out);
        i += m[0].length;
        continue;
      }
    }

    if (src.startsWith('**', i) || src.startsWith('__', i)) {
      const delim = src.slice(i, i + 2);
      const end = src.indexOf(delim, i + 2);
      if (end > i + 2) {
        push();
        tokenize(src.slice(i + 2, end), { ...flags, bold: true }, out);
        i = end + 2;
        continue;
      }
    }

    if (ch === '*' || ch === '_') {
      const intraword = ch === '_' && i > 0 && WORD.test(src[i - 1]);
      const next = src[i + 1];
      if (!intraword && next && !/\s/.test(next) && next !== ch) {
        let end = src.indexOf(ch, i + 1);
        while (
          end !== -1 &&
          (/\s/.test(src[end - 1]) ||
            src[end - 1] === ch ||
            src[end + 1] === ch ||
            (ch === '_' && WORD.test(src[end + 1] ?? '')))
        ) {
          end = src.indexOf(ch, end + 1);
        }
        if (end !== -1) {
          push();
          tokenize(src.slice(i + 1, end), { ...flags, italic: true }, out);
          i = end + 1;
          continue;
        }
      }
    }

    buf += ch;
    i += 1;
  }
  push();
}

export function parseInline(text: string, flags: Flags = {}): Span[] {
  const out: Span[] = [];
  tokenize(text, flags, out);
  return out;
}

/** Markdown reduced to its words — for excerpts and previews. */
export function markdownToPlain(body: unknown, maxLength = 200): string {
  const plain = parseBlocks(body)
    .map((b) => {
      switch (b.kind) {
        case 'rule':
        case 'image':
          return '';
        case 'list':
          return b.items.map((item) => spansToText(parseInline(item))).join(' · ');
        default:
          return spansToText(parseInline(b.text));
      }
    })
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxLength ? `${plain.slice(0, maxLength).replace(/\s+\S*$/, '')}…` : plain;
}

function spansToText(spans: Span[]): string {
  return spans.map((s) => s.text).join('');
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

interface Ctx {
  family?: string;
  lang?: string;
  fontSize: number;
  lineHeight: number;
  color: string;
  muted: string;
  accent: string;
}

/** Pick a face for a span: an explicit family wins; otherwise the language's face at the right weight. */
function faceFor(ctx: Ctx, flags: Flags) {
  if (flags.code) return { fontFamily: FONTS.mono };
  if (ctx.family) {
    return {
      fontFamily: ctx.family,
      fontWeight: flags.bold ? ('700' as const) : undefined,
      fontStyle: flags.italic ? ('italic' as const) : undefined,
    };
  }
  if (ctx.lang === 'te') {
    // Noto Serif Telugu has no italic; italics read as a quieter colour instead.
    return { fontFamily: flags.bold ? FONTS.teluguBold : FONTS.telugu };
  }
  if (flags.bold && flags.italic) return { fontFamily: FONTS.serifSemiBoldItalic };
  if (flags.bold) return { fontFamily: FONTS.serifBold };
  if (flags.italic) return { fontFamily: FONTS.serifItalic };
  return { fontFamily: FONTS.serif };
}

function openLink(url: string) {
  Linking.openURL(url).catch(() => {
    // Nothing sensible to do: the link is the writer's, not ours.
  });
}

/** Spans as children of a parent Text: plain runs inherit, styled runs nest. */
function renderSpans(spans: Span[], ctx: Ctx): ReactNode[] {
  return spans.map((span, i) => {
    if (!span.bold && !span.italic && !span.code && !span.href) return span.text;
    const teluguItalic = ctx.lang === 'te' && span.italic && !ctx.family;
    return (
      <Text
        key={i}
        style={[
          faceFor(ctx, span),
          teluguItalic && { color: ctx.muted },
          span.code && { fontSize: ctx.fontSize * 0.88, backgroundColor: `${ctx.accent}14` },
          span.href && { color: ctx.accent, textDecorationLine: 'underline' },
        ]}
        onPress={span.href ? () => openLink(span.href as string) : undefined}
        accessibilityRole={span.href ? 'link' : undefined}
        suppressHighlighting={!span.href}
      >
        {span.text}
      </Text>
    );
  });
}

function MarkdownImage({ url, alt, ctx }: { url: string; alt: string; ctx: Ctx }) {
  const [ratio, setRatio] = useState(16 / 10);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return alt ? (
      <Text style={{ color: ctx.muted, fontFamily: FONTS.serifItalic, fontSize: ctx.fontSize - 2, textAlign: 'center' }}>
        {alt}
      </Text>
    ) : null;
  }
  return (
    <View style={styles.imageWrap}>
      <Image
        source={{ uri: url }}
        style={{ width: '100%', aspectRatio: ratio, borderRadius: 12 }}
        contentFit="cover"
        transition={200}
        onLoad={(e) => {
          const { width, height } = e.source;
          if (width > 0 && height > 0) setRatio(width / height);
        }}
        onError={() => setFailed(true)}
        accessible={Boolean(alt)}
        accessibilityLabel={alt || undefined}
        accessibilityIgnoresInvertColors
      />
      {alt ? (
        <Text style={{ color: ctx.muted, fontFamily: FONTS.serifItalic, fontSize: ctx.fontSize - 3, textAlign: 'center', marginTop: 6 }}>
          {alt}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The reader's body renderer, good for verse, plays and essays alike:
 * #/##/### headings, *italic* and **bold** (nested), paragraphs split on
 * blank lines with single line breaks kept (stanzas), > quotes, --- as a
 * centred fleuron, - and 1. lists, [links](url) and ![images](url).
 * Defensive about input: non-string bodies are coerced, never thrown on.
 */
export function Markdown({
  body,
  fontFamily,
  fontSize = 16,
  lineHeight = 26,
  color,
  mutedColor,
  accent,
  lang,
}: MarkdownProps) {
  const { colors } = useAppTheme();
  const ctx: Ctx = {
    family: fontFamily,
    lang,
    fontSize,
    lineHeight,
    color: color ?? colors.text,
    muted: mutedColor ?? colors.muted,
    accent: accent ?? colors.accent,
  };
  const blocks = parseBlocks(body);
  const bodyFace = fontFamily ?? fontFor(lang, 'regular');
  const headingFace = fontFamily ?? fontFor(lang, 'semibold');
  const gap = Math.round(fontSize * 1.1);

  return (
    <View style={{ gap }}>
      {blocks.map((block, i) => {
        switch (block.kind) {
          case 'heading': {
            const scale = block.level === 1 ? 1.6 : block.level === 2 ? 1.35 : 1.15;
            const size = Math.round(fontSize * scale);
            return (
              <Text
                key={i}
                accessibilityRole="header"
                style={{
                  color: ctx.color,
                  fontFamily: headingFace,
                  fontSize: size,
                  lineHeight: Math.round(size * 1.25),
                  marginTop: i === 0 ? 0 : gap,
                }}
              >
                {renderSpans(parseInline(block.text), ctx)}
              </Text>
            );
          }
          case 'rule':
            return (
              <Text
                key={i}
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{
                  color: ctx.accent,
                  opacity: 0.6,
                  textAlign: 'center',
                  fontSize: Math.round(fontSize * 1.15),
                  lineHeight: Math.round(fontSize * 1.6),
                  marginVertical: gap,
                }}
              >
                {FLEURON}
              </Text>
            );
          case 'image':
            return <MarkdownImage key={i} url={block.url} alt={block.alt} ctx={ctx} />;
          case 'quote':
            return (
              <View key={i} style={[styles.quote, { borderLeftColor: `${ctx.accent}66` }]}>
                <Text style={{ color: ctx.muted, fontFamily: bodyFace, fontSize, lineHeight }}>
                  {renderSpans(parseInline(block.text, { italic: lang !== 'te' }), ctx)}
                </Text>
              </View>
            );
          case 'list':
            return (
              <View key={i} style={styles.list}>
                {block.items.map((item, j) => (
                  <View key={j} style={styles.listItem}>
                    <Text
                      style={[
                        styles.marker,
                        {
                          color: ctx.accent,
                          fontFamily: block.ordered ? FONTS.serifSemiBold : FONTS.serif,
                          fontSize,
                          lineHeight,
                          minWidth: block.ordered ? Math.max(26, fontSize * 1.6) : fontSize * 1.1,
                        },
                      ]}
                    >
                      {block.ordered ? `${block.start + j}.` : '•'}
                    </Text>
                    <Text style={{ flex: 1, color: ctx.color, fontFamily: bodyFace, fontSize, lineHeight }}>
                      {renderSpans(parseInline(item), ctx)}
                    </Text>
                  </View>
                ))}
              </View>
            );
          default: {
            // A paragraph that is one italic run is a stage direction: quieter, like the web.
            const direction = /^\*[^*]+\*$/.test(block.text) || /^_[^_]+_$/.test(block.text);
            const tone = direction ? ctx.muted : ctx.color;
            return (
              <Text key={i} style={{ color: tone, fontFamily: bodyFace, fontSize, lineHeight }}>
                {renderSpans(parseInline(block.text), ctx)}
              </Text>
            );
          }
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 2, paddingLeft: 14, marginLeft: 2, paddingVertical: 2 },
  list: { gap: 6 },
  listItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  marker: { textAlign: 'right' },
  imageWrap: { width: '100%' },
});
