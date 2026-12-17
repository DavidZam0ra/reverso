# Reverso

App web (PWA, mobile-first) para **llevar el control de tus entrenamientos**: un calendario donde planificas, registras lo que haces de verdad (y por qué no hiciste lo que tocaba), y ves cómo vas. Encima, un **coach con IA** al que preguntar dudas y que propone las siguientes sesiones. Cualquier deporte; nace del cuaderno de papel de un triatleta (Jorge).

"Reverso" es un nombre en clave, por el reverso de la hoja donde Jorge apunta el detalle de cada entreno.

## Documentación (léela antes de tocar algo de su área)

| Archivo | Qué contiene |
|---|---|
| `docs/contexto.md` | Todo el producto: problema, decisiones, principios, integraciones, IA, negocio, competencia. **Fuente de verdad del "qué" y del "por qué".** |
| `docs/modelo-datos.md` | Esquema PostgreSQL, estados derivados, RLS. Preparado para equipos aunque hoy no se usen. |
| `docs/design.md` | Dirección visual "Pista": tokens, componentes, layout, estados y accesibilidad. **Única fuente de verdad del diseño.** Las pantallas de Stitch (`docs/design/stitch/`) son solo referencia visual. |
| `docs/plan-mvp.md` | Fases y orden de trabajo. |

Si una decisión de estos documentos choca con lo que te piden, pregunta antes de decidir.

## Principios de producto (no negociables)

1. **El calendario y el seguimiento son el núcleo.** La IA es un extra: la app debe ser útil sin gastar un token.
2. **Plan y realidad por separado.** `planned_sessions` y `activities` son registros distintos y enlazados. El estado (hecha, cambiada, no hecha, extra) se deriva.
3. **100% editable.** Todo se puede cambiar o mover; se borra de forma lógica (`deleted_at`).
4. **Detalle progresivo.** Solo son obligatorios el deporte y el día. Todo el código (UI, reportes, IA) tolera datos incompletos.
5. **Registrar tiene que ser más rápido que el papel.** Garmin automático; voz o texto en lenguaje natural con confirmación; formulario como respaldo.
6. **Vacaciones y descansos no penalizan** en reportes ni en la barra de objetivos.
7. **Cualquier deporte.** Catálogo de deportes como datos, con 4 plantillas de registro: resistencia, fuerza, bloques y básico.
8. **Funciona sin cobertura.** Registro y notas de voz se guardan en el móvil (IndexedDB) y se sincronizan al volver la conexión (patrón Blurt). IDs generados en el cliente.
9. **Privacidad desde el primer usuario.** Consentimiento al registrarse, exportar datos y borrar la cuenta de verdad.
10. **Usuario individual primero.** Equipos y entrenadores: el modelo de datos ya los soporta; no se construye UI ni lógica de equipos hasta que se pida.

## Stack

- **Plataforma**: nuevo AWS Amplify (dic. 2026): hosting + CI/CD + PostgreSQL serverless con RLS + Better Auth. Región UE (`eu-north-1`, Estocolmo).
- **Auth**: Google (proveedor social en `amplify.jsonc`) + email y contraseña, los dos.
- **App**: Next.js (App Router) + TypeScript estricto. El backend vive en route handlers / server actions (Amplify no ejecuta un servidor aparte).
- **BD**: PostgreSQL con migraciones SQL versionadas en el repo. Las consultas de usuario van por la Data API con su token; **Drizzle** solo en trabajos del backend (ver `docs/adr/0001-acceso-datos-rls.md`).
- **IA**: detrás de puertos. Transcripción + extracción estructurada (patrón del proyecto Blurt: Groq, Whisper y un LLM con tool calling y JSON schema). LLM intercambiable por configuración (Groq / Bedrock UE).
- **Tareas programadas**: Amplify no tiene cron → GitHub Actions programado que llama a `/api/cron/*` con un secreto (keep-alive diario contra la BD, sincronización con Garmin y resúmenes).
- **Estilos**: Tailwind CSS 4, con los tokens de `docs/design.md` como configuración (`@theme` en `src/ui/tokens.css`). Sin `style={…}` (lo bloquea la CSP), gradientes decorativos, desenfoques ni emojis. Fuentes: Space Grotesk para la interfaz y JetBrains Mono con cifras tabulares para los números.

## Arquitectura

Hexagonal, pero **pragmática**: sin capas ni abstracciones que no aporten. El dominio no conoce Next.js, Amplify ni Drizzle.

```
src/
  domain/          entidades, value objects (Pace, Duration…), reglas puras (estado de sesión, carga, progreso de objetivo)
  application/     casos de uso (RegisterActivity, ParseCaptureEntry, LinkActivityToPlan, ComputeGoalProgress…) + puertos
  infrastructure/  adaptadores: db (Drizzle), llm (groq, bedrock), transcription, garmin, fit-parser, auth
  app/             Next.js: páginas, componentes de UI y route handlers finos que solo llaman a casos de uso
  ui/              componentes visuales reutilizables (tokens Pista)
```

- Reglas de cálculo (ritmos, estado de sesión, carga RPE × min, % de objetivo) → funciones puras en `domain/` con tests.
- Todo acceso a datos de usuario respeta RLS: las consultas se hacen con el usuario autenticado, nunca con una clave de admin salvo en jobs del backend.

## IA: reglas

- El coach **no inventa datos**: responde con herramientas que consultan la BD (`get_sessions`, `get_weekly_summary`, `get_goal`, `get_session_detail`…). Se le pasan resúmenes agregados en SQL, no el historial crudo.
- Las propuestas salen en **JSON con schema**, y el usuario las acepta antes de que se conviertan en `planned_sessions`.
- Límites en código: incremento máximo de carga semanal, descansos mínimos.
- Molestias leves → consejos de sentido común y ajuste del plan. Señales de alarma (dolor agudo, hinchazón, cojear, dolor que no mejora, dolor en el pecho, mareos) → recomendar médico o fisio. Nunca diagnosticar ni recetar.
- Cada llamada al LLM: comprobar la cuota del plan y el tope de gasto global, y registrar en `ai_usage`.
- Datos de salud: zero data retention en el proveedor si existe; no guardar audios.

## Fuera del alcance (hasta que se pida)

UI de equipos o entrenadores, pagos, importar historial de otras apps (va en la Fase 2), app nativa o Capacitor, Apple Watch nativo, Huawei, Strava (**prohibido**: sus condiciones no permiten usar sus datos con IA).

## Convenciones

- Idioma: código e identificadores en inglés; textos de la UI y documentación en español.
- Commits: Conventional Commits. Ramas `feat/…`, `fix/…`.
- Tests: Vitest para dominio y casos de uso; Playwright para los flujos críticos (registrar sesión, plan frente a realidad).
- Sin dependencias nuevas sin motivo claro; preferir la plataforma (fetch, Intl, CSS).
- Accesibilidad: `<button>`/`<a>` reales, objetivos táctiles ≥ 44 px, contraste ≥ 4.5:1.
- Secretos solo en variables de entorno de Amplify; nunca en el repo.
- Seguridad: la skill del proyecto `.claude/skills/reverso-security` se aplica al tocar endpoints, BD, integraciones, IA o secretos, y siempre antes de cada push (incluye `/security-review` y, si están instalados, los plugins de Trail of Bits `differential-review` y `static-analysis`). **Léela antes de escribir código** que toque esas áreas, no solo al final. Todo input se valida con Zod.
