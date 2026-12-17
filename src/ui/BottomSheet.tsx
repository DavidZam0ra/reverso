"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

interface BottomSheetProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Native modal dialog: it traps the focus, closes with Escape and gives the focus back. */
export function BottomSheet({ title, isOpen, onClose, children }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (isOpen && !dialog?.open) dialog?.showModal();
    if (!isOpen && dialog?.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // The content fills the dialog, so a click on the dialog itself is on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="mx-auto mt-auto max-h-[85dvh] w-full max-w-form overflow-y-auto rounded-t-card border border-b-0 border-border-strong bg-surface text-text backdrop:bg-bg/80 lg:mb-auto lg:rounded-card lg:border-b"
    >
      <div className="flex flex-col gap-lg p-lg pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-md">
          <h2 id={titleId} className="text-headline-md">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="flex size-touch shrink-0 items-center justify-center rounded-pill bg-surface-2"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
