"use client";

import { ReactNode, useEffect, useRef } from "react";

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="max-h-[92vh] w-[calc(100%-24px)] max-w-lg overflow-y-auto rounded-xl p-6 text-navy-900 backdrop:bg-navy-950/60"
    >
      <h2 id="dialog-title" className="text-2xl font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
