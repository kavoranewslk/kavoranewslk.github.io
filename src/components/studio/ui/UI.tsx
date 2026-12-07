"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ToastType } from "../lib/types";
import { cx } from "../lib/util";

/* =====================================================
   Toasts · modal dialogs · confirm() — available everywhere in Studio
   ===================================================== */

type Render = (close: () => void) => ReactNode;

interface UICtx {
  toast(msg: string, type?: ToastType): void;
  /** Opens a dialog; returns a function that closes it. */
  dialog(render: Render): () => void;
  confirm(title: string, text: ReactNode, okLabel?: string): Promise<boolean>;
}

const Ctx = createContext<UICtx | null>(null);
const OutletCtx = createContext<{ id: number; render: Render }[]>([]);

export function useUI() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useUI outside UIProvider");
  return c;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: ToastType }[]>([]);
  const [dialogs, setDialogs] = useState<{ id: number; render: Render }[]>([]);
  const seq = useRef(0);

  const toast = useCallback((msg: string, type: ToastType = "") => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "bad" ? 6000 : 3200);
  }, []);

  const dialog = useCallback((render: Render) => {
    const id = ++seq.current;
    const close = () => setDialogs((d) => d.filter((x) => x.id !== id));
    setDialogs((d) => [...d, { id, render: () => render(close) }]);
    return close;
  }, []);

  const confirm = useCallback(
    (title: string, text: ReactNode, okLabel = "Delete") =>
      new Promise<boolean>((res) => {
        let done = false;
        const finish = (v: boolean, close: () => void) => {
          if (done) return;
          done = true;
          close();
          res(v);
        };
        dialog((close) => (
          <Modal
            title={title}
            onClose={() => finish(false, close)}
            footer={
              <>
                <button className="btn" onClick={() => finish(false, close)}>
                  Cancel
                </button>
                <button className="btn primary" autoFocus onClick={() => finish(true, close)}>
                  {okLabel}
                </button>
              </>
            }
          >
            <p style={{ margin: 0 }}>{text}</p>
          </Modal>
        ));
      }),
    [dialog],
  );

  const value = useMemo(() => ({ toast, dialog, confirm }), [toast, dialog, confirm]);
  return (
    <Ctx.Provider value={value}>
      <OutletCtx.Provider value={dialogs}>{children}</OutletCtx.Provider>
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("toast", t.type)}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** Renders open dialogs. Place it inside the providers the dialogs need (e.g. StudioProvider). */
export function DialogOutlet() {
  const dialogs = useContext(OutletCtx);
  return (
    <>
      {dialogs.map((d) => (
        <DialogSlot key={d.id} render={d.render} />
      ))}
    </>
  );
}
function DialogSlot({ render }: { render: Render }) {
  return <>{render(() => {})}</>;
}

/* ---------- Modal ---------- */

export function Modal({
  title,
  onClose,
  footer,
  width,
  busy = false,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: number;
  busy?: boolean;
  children: ReactNode;
}) {
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyRef.current) {
        e.stopPropagation();
        closeRef.current();
      }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal-box" style={width ? { width: `min(${width}px,100%)` } : undefined} role="dialog" aria-modal="true">
        <header>
          <h3>{title}</h3>
          <button className="icon" onClick={() => !busy && onClose()} aria-label="Close" disabled={busy}>
            ✕
          </button>
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------- small shared bits ---------- */

export const Spin = ({ sm = true }: { sm?: boolean }) => <span className={cx("spin", sm && "sm")} />;

export function Loading({ text }: { text?: string }) {
  return (
    <div className="empty">
      <Spin /> {text}
    </div>
  );
}

export function Empty({ icon, children, card = false, style }: { icon: string; children: ReactNode; card?: boolean; style?: React.CSSProperties }) {
  return (
    <div className={cx(card && "card", "empty")} style={style}>
      <b>{icon}</b>
      {children}
    </div>
  );
}

export function ErrorCard({ children }: { children: ReactNode }) {
  return (
    <div className="card">
      <div className="note">{children}</div>
    </div>
  );
}
