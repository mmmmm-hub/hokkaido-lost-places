"use client";

import { useEffect, useRef, useState } from "react";
import { Flag } from "lucide-react";
import styles from "./Comments.module.css";

export const COMMENTS_API = process.env.NEXT_PUBLIC_COMMENTS_API ?? "";
const REASONS = ["悪口・差別", "個人の情報", "宣伝", "うそ・誤り", "その他"];

type Item = { id: number; name: string; body: string; created_at: string };

/** 場所ごとのコメント欄、または全体の掲示板(thread="board")。API が無いときは何も出さない */
export function Comments({ thread, title = "コメント" }: { thread: string; title?: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<number | null>(null);
  const opened = useRef(0);
  const trap = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const res = await fetch(`${COMMENTS_API}/comments?thread=${encodeURIComponent(thread)}`);
      const out = await res.json();
      setItems(Array.isArray(out.comments) ? out.comments : []);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    if (!COMMENTS_API) return;
    opened.current = Date.now();
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread]);

  if (!COMMENTS_API) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const res = await fetch(`${COMMENTS_API}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ thread, name, body, website: trap.current?.value ?? "", elapsed: Date.now() - opened.current }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) setMessage(out.error ?? "送れませんでした");
      else {
        setBody("");
        setMessage(out.pending ? "受け付けました。確認してから載せます" : "書き込みました");
        load();
      }
    } catch {
      setMessage("送れませんでした。時間をおいてお試しください");
    } finally {
      setSending(false);
    }
  };

  const report = async (id: number, reason: string) => {
    setReporting(null);
    await fetch(`${COMMENTS_API}/report`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, reason }),
    }).catch(() => null);
    setMessage("通報を受け付けました");
  };

  return (
    <section className={styles.wrap} aria-labelledby={`c-${thread}`}>
      <h2 id={`c-${thread}`}>{title}</h2>
      {items === null ? (
        <p className={styles.muted}>読み込んでいます</p>
      ) : items.length === 0 ? (
        <p className={styles.muted}>まだ書き込みはありません。</p>
      ) : (
        <ol className={styles.list}>
          {items.map((c) => (
            <li key={c.id}>
              <p className={styles.meta}>
                <span>{c.name}</span>
                <time dateTime={c.created_at}>{c.created_at.slice(0, 10)}</time>
                <button type="button" className={styles.flag} onClick={() => setReporting(reporting === c.id ? null : c.id)} aria-label="通報する">
                  <Flag size={13} aria-hidden="true" />
                </button>
              </p>
              {/* 文字として出す(HTML として読まない) */}
              <p className={styles.body}>{c.body}</p>
              {reporting === c.id ? (
                <p className={styles.reasons}>
                  {REASONS.map((r) => (
                    <button key={r} type="button" className="chip" onClick={() => report(c.id, r)}>
                      {r}
                    </button>
                  ))}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <form className={styles.form} onSubmit={send}>
        <label className={styles.trap} aria-hidden="true">
          ウェブサイト
          <input ref={trap} name="website" tabIndex={-1} autoComplete="off" />
        </label>
        <label>
          <span>名前(なくてもよい)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" />
        </label>
        <label>
          <span>本文</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={400} rows={3} required />
        </label>
        <p className={styles.note}>
          思い出や、今のようすなど。リンク・連絡先・人の名前を出すことは書けません。通報が集まると隠れます。
        </p>
        <div className={styles.row}>
          <span className={styles.count}>{body.length}/400</span>
          <button type="submit" className="btn" disabled={sending || body.trim().length < 2}>
            書き込む
          </button>
        </div>
        {message ? (
          <p className={styles.message} role="status">
            {message}
          </p>
        ) : null}
      </form>
    </section>
  );
}
