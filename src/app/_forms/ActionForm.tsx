"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/ui/Button";
import { IDLE, type FormState } from "./form-state";

const MESSAGE_CLASS = { idle: "empty:hidden", error: "text-danger", success: "text-accent" } as const;

interface ActionFormProps {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  submitVariant?: "primary" | "secondary" | "danger";
  children?: ReactNode;
}

/** A form wired to a server action: pending state, and its answer announced to screen readers. */
export function ActionForm({ action, submitLabel, submitVariant, children }: ActionFormProps) {
  const [state, dispatch, isPending] = useActionState(action, IDLE);

  // React empties the form after `action`; submitting by hand keeps what the user typed.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  }

  return (
    <form action={dispatch} onSubmit={submit} className="flex flex-col gap-lg">
      {children}
      <p role={state.status === "error" ? "alert" : "status"} className={MESSAGE_CLASS[state.status]}>
        {state.message}
      </p>
      <Button type="submit" block variant={submitVariant} disabled={isPending}>
        {isPending ? "Un momento…" : submitLabel}
      </Button>
    </form>
  );
}
