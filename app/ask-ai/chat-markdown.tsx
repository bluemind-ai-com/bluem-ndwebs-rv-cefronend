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
  const firstLetter = text.match(/\p{Letter}/u)?.[0];
  return firstLetter && /\p{Script=Arabic}|\p{Script=Hebrew}/u.test(firstLetter) ? "rtl" : "ltr";
}

// Isolate Latin names and prices without changing the text copied or sent to AI.
export function mixedText(children: ReactNode): ReactNode {
  return Children.map(children, child => typeof child !== "string" ? child : child.split(/([A-Za-z0-9]+(?:[.,][0-9]+)*(?:[ \u00a0]+[A-Za-z0-9]+(?:[.,][0-9]+)*)*)/g)
    .map((part, index) => index % 2 ? <bdi dir="ltr" key={index}>{part}</bdi> : part));
}

export function ChatMarkdown({ children }: { children: string }) {
  const { locale } = useLocalization();
  const ui = chatUiCopy[locale];
  const components = useMemo<Components>(() => ({
    a: ({ href, children }) => {
      let label: string | undefined;
      try {
        const url = new URL(href || "", "https://bluemindwebservice.com");
        if (["bluemindwebservice.com", "www.bluemindwebservice.com"].includes(url.hostname)) {
          label = ({ "/quote": ui.prices, "/care": ui.care, "/contact": ui.contact } as Record<string, string>)[url.pathname];
        }
      } catch { /* Invalid URLs stay subject to react-markdown's safe URL handling. */ }
      if (!href) return <span>{children}</span>;
      return <a href={href} target="_blank" rel="noopener noreferrer" title={ui.newTab}>
        <bdi>{label || children}</bdi><ExternalLink className={styles.linkIcon} size={13} aria-hidden="true" />
        <span className={styles.srOnly}> ({ui.newTab})</span>
      </a>;
    },
    img: ({ alt }) => <span>{alt}</span>,
    pre: ({ children }) => <pre tabIndex={0} aria-label={chatCopy[locale].codeBlock}>{children}</pre>,
    table: ({ children }) => <div className={styles.tableScroll} role="region" tabIndex={0} aria-label={ui.table}><table>{children}</table></div>,
    p: ({ children }) => <p>{mixedText(children)}</p>,
    li: ({ children }) => <li>{mixedText(children)}</li>,
    strong: ({ children }) => <strong>{mixedText(children)}</strong>,
    em: ({ children }) => <em>{mixedText(children)}</em>,
    h1: ({ children }) => <h1>{mixedText(children)}</h1>,
    h2: ({ children }) => <h2>{mixedText(children)}</h2>,
    h3: ({ children }) => <h3>{mixedText(children)}</h3>,
    th: ({ children, style }) => <th style={style}>{mixedText(children)}</th>,
    td: ({ children, style }) => <td style={style}>{mixedText(children)}</td>,
  }), [locale, ui]);
  return <Markdown skipHtml remarkPlugins={[remarkGfm]} components={components}>{children}</Markdown>;
}
