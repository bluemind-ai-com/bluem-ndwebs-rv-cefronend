"use client";

import { Children, useMemo, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExternalLink } from "lucide-react";
import { useLocalization } from "../../components/localization-provider";
import { chatCopy } from "./chat-copy";
import { chatUiCopy } from "./chat-ui-copy";
import styles from "./chat-workspace.module.css";

export function messageDirection(text: string) {
  const letters = text.match(/\p{Letter}/gu) || [];
  const isRtl = (letter: string) => /\p{Script=Arabic}|\p{Script=Hebrew}/u.test(letter);
  // An English package name can lead an otherwise Arabic response.
  return isRtl(letters[0] || "") || letters.filter(isRtl).length > letters.length / 2 ? "rtl" : "ltr";
}

// Isolate Latin names and prices without changing the text copied or sent to AI.
export function mixedText(children: ReactNode): ReactNode {
  return Children.map(children, child => typeof child !== "string" ? child : child.split(/([A-Za-z0-9]+(?:[.,][0-9]+|[-\u2013\u2014][0-9]+)*(?:[ \u00a0]+[A-Za-z0-9]+(?:[.,][0-9]+|[-\u2013\u2014][0-9]+)*)*)/g)
    .map((part, index) => index % 2 ? <bdi dir="ltr" key={index}>{part}</bdi> : part));
}

function ResponseLink({ href, children }: { href?: string; children?: ReactNode }) {
  const { locale } = useLocalization();
  const ui = chatUiCopy[locale];
  let label: string | undefined;
  try {
    const url = new URL(href || "", "https://bluemindwebservice.com");
    if (["bluemindwebservice.com", "www.bluemindwebservice.com"].includes(url.hostname)) {
      label = ({ "/quote": ui.prices, "/care": ui.care, "/contact": ui.contact } as Record<string, string>)[url.pathname];
    }
  } catch { /* Markdown has already applied its safe URL policy. */ }
  if (!href) return <span>{children}</span>;
  if (href.startsWith("mailto:")) return <a href={href}><bdi>{children}</bdi></a>;
  return <a href={href} target="_blank" rel="noopener noreferrer" title={ui.newTab}>
    <bdi>{label || children}</bdi><ExternalLink className={styles.linkIcon} size={13} aria-hidden="true" />
    <span className={styles.srOnly}> ({ui.newTab})</span>
  </a>;
}

// Some responses use bare site paths. Only link these known destinations in
// parsed text nodes; code and existing Markdown links remain untouched.
function responseText(children: ReactNode): ReactNode {
  return Children.map(children, child => {
    if (typeof child !== "string") return child;
    const parts: ReactNode[] = [];
    let cursor = 0;
    for (const match of child.matchAll(/(^|[\s([{])\/(quote|care|contact)(?=$|[\s)\]},.!?;:])/g)) {
      const start = match.index + match[1].length;
      parts.push(mixedText(child.slice(cursor, start)));
      parts.push(<ResponseLink key={start} href={`/${match[2]}`}>{`/${match[2]}`}</ResponseLink>);
      cursor = match.index + match[0].length;
    }
    parts.push(mixedText(child.slice(cursor)));
    return parts;
  });
}

export function ChatMarkdown({ children }: { children: string }) {
  const { locale } = useLocalization();
  const ui = chatUiCopy[locale];
  const components = useMemo<Components>(() => ({
    a: ResponseLink,
    img: ({ alt }) => <span>{alt}</span>,
    pre: ({ children }) => <pre tabIndex={0} aria-label={chatCopy[locale].codeBlock}>{children}</pre>,
    table: ({ children }) => <div className={styles.tableScroll} role="region" tabIndex={0} aria-label={ui.table}><table>{children}</table></div>,
    p: ({ children }) => <p>{responseText(children)}</p>,
    li: ({ children }) => <li>{responseText(children)}</li>,
    strong: ({ children }) => <strong>{responseText(children)}</strong>,
    em: ({ children }) => <em>{responseText(children)}</em>,
    h1: ({ children }) => <h1>{responseText(children)}</h1>,
    h2: ({ children }) => <h2>{responseText(children)}</h2>,
    h3: ({ children }) => <h3>{responseText(children)}</h3>,
    h4: ({ children }) => <h4>{responseText(children)}</h4>,
    h5: ({ children }) => <h5>{responseText(children)}</h5>,
    h6: ({ children }) => <h6>{responseText(children)}</h6>,
    del: ({ children }) => <del>{responseText(children)}</del>,
    th: ({ children, style }) => <th style={style}>{responseText(children)}</th>,
    td: ({ children, style }) => <td style={style}>{responseText(children)}</td>,
  }), [locale, ui]);
  return <Markdown skipHtml remarkPlugins={[remarkGfm]} components={components}>{children}</Markdown>;
}
