import styles from "./screen-header.module.css";

export function ScreenHeader({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <header className={styles.header}>
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
