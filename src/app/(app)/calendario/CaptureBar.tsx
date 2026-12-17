import { useEffect, useState } from "react";
import { listCaptureNotes, onCaptureNotesChange } from "@/client/offline/capture-notes";
import { Icon } from "@/ui/Icon";

interface CaptureBarProps {
  accountId: string;
  onWrite: () => void;
  onSpeak: () => void;
}

function labelOf(pending: number): string {
  if (pending === 0) return "Cuéntame tu entreno…";
  return pending === 1 ? "1 nota por revisar" : `${pending} notas por revisar`;
}

/** Always at hand, over the navigation: recording has to be faster than the paper. */
export function CaptureBar({ accountId, onWrite, onSpeak }: CaptureBarProps) {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const count = () =>
      void listCaptureNotes(accountId).then(
        (notes) => setPending(notes.length),
        () => undefined,
      );
    count();
    return onCaptureNotesChange(count);
  }, [accountId]);

  return (
    <>
      {/* Keeps the end of the page from staying under the bar. */}
      <div aria-hidden="true" className="h-12" />
      <div className="fixed inset-x-lg bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 lg:bottom-lg lg:left-[calc(220px+16px)]">
        <div className="mx-auto flex max-w-form items-center rounded-pill border border-border-strong bg-surface-2 p-xs">
          <button type="button" onClick={onWrite} className="min-h-touch min-w-0 flex-1 truncate px-lg text-left text-text-muted">
            {labelOf(pending)}
          </button>
          <button
            type="button"
            aria-label="Grabar nota de voz"
            onClick={onSpeak}
            className="flex size-touch shrink-0 items-center justify-center rounded-pill bg-accent text-on-accent"
          >
            <Icon name="mic" />
          </button>
        </div>
      </div>
    </>
  );
}
