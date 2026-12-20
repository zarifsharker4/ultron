// Safe Markdown renderer. It builds React elements only (no innerHTML, no dangerouslySetInnerHTML),
// so model output can never inject HTML or scripts. Supports headings, bold, italic, inline code,
// fenced code blocks, lists, quotes, links (http/https/mailto only), horizontal rules and paragraphs.

import React, { useMemo } from 'react';

export type MdInline =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strike'; text: string }
  | { type: 'link'; text: string; href: string };

export type MdBlock =
  | { type: 'code'; lang: string; text: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'hr' }
  | { type: 'para'; text: string };

export function safeHref(raw: string): string | null {
  const url = (raw || '').trim();
  if (/^https?:\/\/[^\s<>"']+$/i.test(url)) return url;
  if (/^mailto:[^\s<>"']+$/i.test(url)) return url;
  return null;
}

/** Parse inline markup into plain tokens. Unknown syntax stays as literal text. */
export function parseInline(src: string, depth = 0): MdInline[] {
  const out: MdInline[] = [];
  let text = '';
  const push = () => {
    if (text) {
      out.push({ type: 'text', text });
      text = '';
    }
  };
  let i = 0;
  const s = src || '';
  while (i < s.length) {
    const ch = s[i];
    // inline code: `code`
    if (ch === '`') {
      const end = s.indexOf('`', i + 1);
      if (end > i + 1 && end - i < 400) {
        push();
        out.push({ type: 'code', text: s.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    // link: [text](url)
    if (ch === '[' && depth < 3) {
      const close = s.indexOf('](', i + 1);
      if (close > i) {
        const end = s.indexOf(')', close + 2);
        if (end > close) {
          const label = s.slice(i + 1, close);
          const href = safeHref(s.slice(close + 2, end));
          if (href) {
            push();
            const inner = parseInline(label, depth + 1);
            out.push({ type: 'link', text: inner.map((t) => t.text).join(''), href });
            i = end + 1;
            continue;
          }
        }
      }
    }
    // bold: **text** or __text__
    const two = s.slice(i, i + 2);
    if ((two === '**' || two === '__') && depth < 3) {
      const end = s.indexOf(two, i + 2);
      if (end > i + 2 && end - i < 1200) {
        const innerSrc = s.slice(i + 2, end);
        if (innerSrc.trim()) {
          push();
          const inner = parseInline(innerSrc, depth + 1);
          out.push({ type: 'bold', text: inner.map(plainOf).join('') });
          i = end + 2;
          continue;
        }
      }
    }
    // strike: ~~text~~
    if (two === '~~' && depth < 3) {
      const end = s.indexOf('~~', i + 2);
      if (end > i + 2 && end - i < 600) {
        push();
        out.push({ type: 'strike', text: s.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    // italic: *text* or _text_ (not inside a word for _)
    if ((ch === '*' || (ch === '_' && (i === 0 || /\s/.test(s[i - 1])))) && depth < 3) {
      const end = s.indexOf(ch, i + 1);
      if (end > i + 1 && end - i < 600 && !/\s/.test(s.slice(i + 1, end).slice(-1))) {
        const innerSrc = s.slice(i + 1, end);
        if (innerSrc.trim()) {
          push();
          const inner = parseInline(innerSrc, depth + 1);
          out.push({ type: 'italic', text: inner.map(plainOf).join('') });
          i = end + 1;
          continue;
        }
      }
    }
    text += ch;
    i++;
  }
  push();
  return out;
}

function plainOf(t: MdInline): string {
  return t.text;
}

/** Parse a full reply into blocks. Fenced code blocks are never parsed for markup. */
export function parseMarkdown(src: string): MdBlock[] {
  const lines = (src || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) {
      blocks.push({ type: 'para', text: para.join('\n') });
      para = [];
    }
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // fenced code
    const fence = line.match(/^\s*```([A-Za-z0-9_+-]{0,20})\s*$/);
    if (fence) {
      flush();
      const lang = fence[1] || '';
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++; // skip closing fence (or end)
      blocks.push({ type: 'code', lang, text: body.join('\n') });
      continue;
    }
    // heading
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (h) {
      flush();
      blocks.push({ type: 'heading', level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    // horizontal rule
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }
    // blockquote
    if (/^\s{0,3}>\s?/.test(line)) {
      flush();
      const q: string[] = [];
      while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
        q.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: q.join('\n') });
      continue;
    }
    // unordered list
    if (/^\s{0,3}[-*+]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^\s{0,3}[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s{0,3}[-*+]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }
    // ordered list
    if (/^\s{0,3}\d{1,3}[.)]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^\s{0,3}\d{1,3}[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s{0,3}\d{1,3}[.)]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }
    para.push(line);
    i++;
  }
  flush();
  return blocks;
}

function Inline({ text }: { text: string }) {
  const tokens = useMemo(() => parseInline(text), [text]);
  return (
    <>
      {tokens.map((t, i) => {
        switch (t.type) {
          case 'bold':
            return <strong key={i}>{t.text}</strong>;
          case 'italic':
            return <em key={i}>{t.text}</em>;
          case 'strike':
            return <s key={i}>{t.text}</s>;
          case 'code':
            return (
              <code key={i} className="md-code">
                {t.text}
              </code>
            );
          case 'link':
            return (
              <a key={i} href={t.href} target="_blank" rel="noopener noreferrer nofollow">
                {t.text}
              </a>
            );
          default:
            return <React.Fragment key={i}>{t.text}</React.Fragment>;
        }
      })}
    </>
  );
}

function Block({ b }: { b: MdBlock }) {
  switch (b.type) {
    case 'code':
      return (
        <div className="md-codeblock">
          <div className="md-codeblock-head">
            <span>{b.lang || 'code'}</span>
          </div>
          <pre>
            <code>{b.text}</code>
          </pre>
        </div>
      );
    case 'heading': {
      const Tag = (b.level <= 1 ? 'h3' : b.level === 2 ? 'h4' : 'h5') as 'h3' | 'h4' | 'h5';
      return (
        <Tag className="md-h">
          <Inline text={b.text} />
        </Tag>
      );
    }
    case 'ul':
      return (
        <ul className="md-ul">
          {b.items.map((it, i) => (
            <li key={i}>
              <Inline text={it} />
            </li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol className="md-ol">
          {b.items.map((it, i) => (
            <li key={i}>
              <Inline text={it} />
            </li>
          ))}
        </ol>
      );
    case 'quote':
      return (
        <blockquote className="md-quote">
          <Inline text={b.text} />
        </blockquote>
      );
    case 'hr':
      return <hr className="md-hr" />;
    default:
      return (
        <p className="md-p">
          <Inline text={b.text} />
        </p>
      );
  }
}

export function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <div className="md">
      {blocks.map((b, i) => (
        <Block key={i} b={b} />
      ))}
    </div>
  );
}

export default Markdown;
