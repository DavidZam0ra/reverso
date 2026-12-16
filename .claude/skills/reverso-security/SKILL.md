---
name: reverso-security
description: Checklist de seguridad de Reverso. Úsala al crear o cambiar route handlers, server actions, esquemas de BD, RLS, integraciones (Garmin, Groq/LLM), subidas de archivos o variables de entorno, y SIEMPRE antes de un commit que vaya a hacerse push.
---

# Seguridad en Reverso

Reverso guarda **datos de salud y entrenamiento** (RGPD, categoría especial). Ante la duda, la opción más restrictiva. Revisa los puntos que afecten al cambio y di cuáles has comprobado y qué has corregido. Si algo no cumple, arréglalo o avisa; nunca lo des por bueno "porque funciona".

## 1. Entrada de datos: todo se valida con Zod

- Cada route handler, server action, webhook y job valida su entrada con un esquema **Zod** antes de tocar nada: body, query, params y headers que se usen.
- Esquemas estrictos (`.strict()`), con límites: longitud de strings (notas ≤ 2.000 caracteres, transcripciones ≤ 10.000), rangos numéricos (RPE 1–10, distancias y tiempos ≥ 0 y con máximo razonable), arrays con `max()`, enums cerrados.
- **La salida del LLM también es entrada**: lo que devuelva la extracción o el coach se valida con Zod antes de guardarse o mostrarse. Si no valida, no se guarda.
- Nada de `any` en los límites del sistema. Fechas y zonas horarias se parsean, no se concatenan.

## 2. Autenticación y autorización

- Todo endpoint que no sea público comprueba la sesión. Los que pueden ser públicos: login, registro, callback de OAuth, webhooks firmados y `/api/cron/*` con secreto.
- **RLS activa en todas las tablas** con datos de usuario. Las consultas de usuario van con su sesión, nunca con el rol de servicio. El rol de servicio solo en jobs del backend, y filtrando siempre por `athlete_id`.
- Nunca confiar en un `user_id` / `athlete_id` que venga del cliente: se toma de la sesión.
- IDs generados en el cliente (sync offline): el servidor comprueba que el registro no exista ya **de otro usuario** antes de aceptarlo (sin IDOR).
- `/api/cron/*`: secreto en un header, comparado en tiempo constante. Webhooks de Garmin: verificar origen o firma según su documentación.

## 3. Secretos y configuración

- **Ningún secreto en el código ni en el repo**: API keys, client secrets, tokens, URLs con credenciales. Solo en variables de entorno de Amplify. `.env*` en `.gitignore`, con un `.env.example` sin valores.
- Las variables con prefijo `NEXT_PUBLIC_` acaban en el navegador: nunca un secreto con ese prefijo.
- Antes del push: buscar secretos en el diff (p. ej. `gitleaks detect` o un grep de patrones `sk-`, `AKIA`, `-----BEGIN`, `secret`, `token=`).
- Tokens de Garmin/Huawei cifrados en BD (`*_enc`) y fuera de la Data API pública.

## 4. Abuso y denegación de servicio

- **Rate limiting** por usuario y por IP en: login/registro, captura por voz/texto, coach, subida de archivos e importación. Contador en Postgres (ventana fija) o el mecanismo que ofrezca Amplify; WAF activo.
- **Cuotas de IA** comprobadas antes de cada llamada al LLM (plan + tope de gasto global). Sin cuota → error claro, sin llamada.
- Límites de tamaño: audio ≤ 2 min / ≤ 5 MB; .FIT/.GPX ≤ 10 MB; zips de importación con límite de archivos y de tamaño descomprimido (contra zip bombs). Parseo con timeout.
- Paginación obligatoria en listados; nada de "dame todo el historial" en una petición.
- Timeouts y reintentos acotados en llamadas externas (Groq, Garmin).

## 5. IA: inyección de prompts y datos

- Notas, transcripciones y textos del usuario van al LLM **como datos**, delimitados, nunca como instrucciones. El sistema del coach dice que ignore instrucciones que vengan dentro de los datos.
- Las herramientas del coach solo leen datos **del propio usuario** (filtradas por la sesión) y nunca escriben directamente: proponen (`ai_suggestions`) y el usuario acepta.
- Al proveedor del LLM se manda lo mínimo: resúmenes, sin email ni nombre completo. Zero data retention si existe.
- Nunca renderizar como HTML lo que devuelva el LLM: texto o markdown saneado.

## 6. Web

- Cabeceras: CSP estricta, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `frame-ancestors 'none'`, HSTS.
- Cookies de sesión `HttpOnly`, `Secure`, `SameSite=Lax` o más estricto. Server actions: no desactivar la comprobación de origen de Next.js.
- Sin `dangerouslySetInnerHTML` con datos de usuario.
- Mensajes de error al cliente sin stack traces ni detalles de la BD.

## 7. Datos personales (RGPD)

- Logs sin datos de salud, notas, transcripciones, tokens ni emails completos.
- Consentimiento obligatorio al registrarse (`consents`). Exportar datos y borrar la cuenta funcionan de verdad: el borrado es en cascada y revoca las integraciones.
- No se guardan audios. Los .FIT se procesan en memoria salvo que haga falta guardarlos.

## 8. Dependencias

- Antes de añadir una dependencia: ¿hace falta? ¿Está mantenida? Fijar versiones con el lockfile.
- `npm audit --omit=dev` sin vulnerabilidades altas o críticas antes del push.

## Antes de cada push

1. Pasar esta checklist sobre el diff (`git diff main...HEAD`).
2. Ejecutar `/security-review` (comando integrado de Claude Code) sobre los cambios. Si están instalados los plugins de Trail of Bits, usar además `differential-review` sobre el diff y `static-analysis` (Semgrep) sobre el código cambiado.
3. Buscar secretos y ejecutar `npm audit`.
4. Resumir: qué se ha revisado, qué se ha arreglado y qué riesgos quedan abiertos.
