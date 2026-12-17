import type { InputHTMLAttributes, ReactNode } from "react";
import styles from "./field.module.css";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  children: ReactNode;
}

export function Checkbox({ children, ...props }: CheckboxProps) {
  return (
    <label className={styles.checkbox}>
      <input type="checkbox" className={styles.box} {...props} />
      <span>{children}</span>
    </label>
  );
}
