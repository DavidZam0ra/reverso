"use client";

import { useState } from "react";
import { Field, type FieldProps } from "./Field";
import { Icon } from "./Icon";

export function PasswordField(props: Omit<FieldProps, "type" | "trailing">) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <Field
      {...props}
      type={isVisible ? "text" : "password"}
      trailing={
        <button
          type="button"
          aria-label="Mostrar lo que escribes"
          aria-pressed={isVisible}
          aria-controls={props.name}
          onClick={() => setIsVisible((visible) => !visible)}
          className="flex size-touch items-center justify-center rounded-seg text-text-muted"
        >
          <Icon name={isVisible ? "eye-off" : "eye"} />
        </button>
      }
    />
  );
}
