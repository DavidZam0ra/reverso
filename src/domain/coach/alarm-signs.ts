import { nameKey } from "../shared/name-key";

/**
 * Signs that need a doctor or a physio, not advice (docs/contexto.md, 7). Checked in code, so the warning
 * is there whatever the model answers.
 */
const ALARM_PATTERNS: readonly RegExp[] = [
  /dolor (muy )?(agudo|punzante|fuerte|intenso)/,
  /pinchazo/,
  /hinchad|hinchazon|inflamad/,
  /cojea|cojeo|cojera|no puedo (apoyar|andar|caminar)/,
  /(dolor|presion|opresion|pinchazo)e?s? (en|de)( el|l)? pecho|duele (el )?pecho/,
  /mareo|mareado|mareada|me maree|desmay/,
  /(falta|me falta|sin) (de )?aire|no puedo respirar|ahogo/,
  /(no mejora|empeora|cada vez (mas|peor)|va a peor)/,
  /palpitaciones|taquicardia/,
];

export function hasAlarmSigns(text: string): boolean {
  const plain = nameKey(text);
  return ALARM_PATTERNS.some((pattern) => pattern.test(plain));
}
