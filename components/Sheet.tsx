"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./Sheet.module.css";

/** スマホでは下から出る、PC では中央に出る選択画面 */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={styles.sheet} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className={styles.body}>
        <div className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            <X size={16} aria-hidden="true" />
            閉じる
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
