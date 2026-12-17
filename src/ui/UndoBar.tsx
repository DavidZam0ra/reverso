import { Icon } from "./Icon";

interface UndoBarProps {
  /** Empty when there is nothing to undo. */
  message: string;
  onUndo: () => void;
  onClose: () => void;
}

/** Stays until it is closed or something else is done: a timer would not give everyone time to read it. */
export function UndoBar({ message, onUndo, onClose }: UndoBarProps) {
  return (
    <div
      role="status"
      className="fixed inset-x-lg bottom-[calc(84px+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-form items-center justify-between gap-md rounded-seg border border-border-strong bg-surface-2 py-xs pr-xs pl-lg empty:hidden lg:bottom-lg"
    >
      {message ? (
        <>
          <span>{message}</span>
          <span className="flex">
            <button type="button" onClick={onUndo} className="min-h-touch px-md font-bold text-accent">
              Deshacer
            </button>
            <button type="button" aria-label="Cerrar aviso" onClick={onClose} className="flex size-touch items-center justify-center">
              <Icon name="close" className="size-4" />
            </button>
          </span>
        </>
      ) : null}
    </div>
  );
}
