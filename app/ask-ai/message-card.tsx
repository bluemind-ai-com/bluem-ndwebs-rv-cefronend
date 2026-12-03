"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { ChatMarkdown, messageDirection } from "./chat-markdown";
import { Check, Copy, Pencil, Share2 } from "lucide-react";
import { messageCardText, type MessageCardContent } from "../lib/ai/message-card";
import styles from "./message-card.module.css";
import { chatCopy } from "./chat-copy";
import { useLocalization } from "../../components/localization-provider";
import { chatUiCopy } from "./chat-ui-copy";

const MessageEditor = dynamic(() => import("./message-card-editor"), { ssr: false });

function copyLabels() {
  const language = document.documentElement.lang.split("-")[0];
  if (language === "ar") return { success: "تم نسخ الرسالة", error: "تعذر النسخ. حدّد الرسالة وانسخها." };
  if (language === "sv") return { success: "Meddelandet kopierat", error: "Kunde inte kopiera. Markera och kopiera meddelandet." };
  return { success: "Message copied", error: "Could not copy. Please select and copy the message." };
}

export function MessageCard({ value, onSave, maxBodyLength = 11000 }: {
  value: MessageCardContent; onSave: (value: MessageCardContent) => void; maxBodyLength?: number;
}) {
  const { locale } = useLocalization();
  const copy = chatCopy[locale];
  const ui = chatUiCopy[locale];
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (timer.current) clearTimeout(timer.current); };
  }, []);

  function announce(error: boolean, text?: string) {
    if (!alive.current) return;
    if (timer.current) clearTimeout(timer.current);
    const labels = copyLabels();
    setCopied(!error && (!text || text === ui.shareCopied));
    setNotice({ text: text || (error ? labels.error : labels.success), error });
    timer.current = setTimeout(() => { setNotice(null); setCopied(false); }, 2000);
  }

  async function copyOrShare(share: boolean) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const text = messageCardText(value);
      if (share && typeof navigator.share === "function") {
        try { await navigator.share({ title: value.title, text }); announce(false, ui.shared); return; }
        catch (error) { announce(!(error instanceof Error && error.name === "AbortError"), error instanceof Error && error.name === "AbortError" ? ui.shareCancelled : ui.shareError); return; }
      }
      await navigator.clipboard.writeText(text);
      announce(false, share ? ui.shareCopied : undefined);
    } catch { announce(true); }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  }

  function closeEditor() {
    setEditing(false);
    editButton.current?.focus();
  }

  return <>
    <section className={styles.card} aria-label={copy.messageCard}>
      <header className={styles.header}>
        <span className={styles.label}>{copy.messageCard}</span>
        <div className={styles.actions} role="group" aria-label={copy.messageCardActions}>
          <button ref={editButton} type="button" aria-label={copy.editMessage} title={copy.edit} aria-haspopup="dialog"
            onClick={() => setEditing(true)}><Pencil size={18} aria-hidden="true" /></button>
          <button type="button" aria-label={copy.copyMessage} title={copied ? copy.copied : copy.copy} disabled={busy}
            onClick={() => void copyOrShare(false)}>{copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}</button>
          <button type="button" aria-label={copy.shareMessage} title={ui.shareText} disabled={busy}
            onClick={() => void copyOrShare(true)}><Share2 size={18} aria-hidden="true" /></button>
        </div>
      </header>
      <div className={styles.content}>
        <h2 className={styles.title} dir="auto">{value.title}</h2>
        <div className={styles.body} dir={messageDirection(value.body)}>
          <ChatMarkdown>{value.body}</ChatMarkdown>
        </div>
      </div>
    </section>
    {editing && <MessageEditor value={value} maxBodyLength={maxBodyLength} onClose={closeEditor}
      onSave={next => { onSave(next); closeEditor(); }} />}
    {notice && createPortal(<div className={styles.toast} role={notice.error ? "alert" : "status"} dir="auto" data-no-translate>{notice.text}</div>, document.body)}
  </>;
}
