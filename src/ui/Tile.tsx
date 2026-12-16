import styles from "./tile.module.css";

interface TileProps {
  value: string;
  label: string;
}

export function Tile({ value, label }: TileProps) {
  return (
    <div className={styles.tile}>
      <span className={styles.value}>{value}</span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
