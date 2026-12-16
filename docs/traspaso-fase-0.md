# Traspaso: Fase 0 a medias (16/12/2026)

Estado al cambiar de ordenador. El equipo de empresa no permite instalar Docker ni la AWS CLI, así que la Fase 0 sigue en otro equipo.

## Hecho (en `main`)

| Paso del plan | Estado | Notas |
|---|---|---|
| 1 Base | ✅ | Next.js 16.5 + TS estricto + ESLint + Vitest + Playwright. `amplify.jsonc` escrito a mano (sin `aws amplifygen3 local init`, porque no había CLI). Cabeceras de seguridad en `next.config.ts`, CSP con nonce en `src/proxy.ts`. |
| 5 Diseño | ✅ | Tokens Pista en `src/ui/tokens.css`, componentes base en `src/ui/`. Test de contraste que lee `tokens.css`. Muestra en `/ui` (solo dev). |
| 8 PWA | ◐ | Hecho el cliente: outbox IndexedDB (`src/client/offline/`), contrato Zod (`src/application/sync/client-change.ts`), `public/sw.js`, manifest, iconos provisionales. **Falta** el servidor de `/api/sync`. |
| 9 Keep-alive | ✅ | `POST /api/cron/keepalive` + `.github/workflows/keepalive.yml` (se salta mientras no haya `PRODUCTION_APP_URL` y `CRON_SECRET`). |
| 10 CI | ✅ | `.github/workflows/ci.yml`. El despliegue solo corre con la variable del repo `AMPLIFY_DEPLOY_ENABLED=true`. Workflows sin validar con actionlint. |
| 2, 3, 4, 6, 7, 11 | ⏳ | Necesitan la AWS CLI y Docker. |

## Decisiones tomadas (no volver a preguntar)

- **Acceso a datos**: Drizzle por conexión directa + `set local role authenticated` con la identidad del usuario en cada transacción (`withUserTx`), tablas en esquema `app` fuera de la Data API. Hay que validarlo en el **spike del paso 2**. Si falla: consultas de usuario por la Data API con el token del usuario (tablas en `public`). Filtrar solo en la app está descartado.
- **Cron**: GitHub Actions (no la Lambda programada de Amplify).
- **Despliegue**: build en GitHub Actions + `aws amplifygen3 deploy --prebuilt`.
- **Email transaccional**: lo investiga Claude en el paso 6; si hace falta cuenta nueva o pago, pregunta antes.
- `cacheComponents` desactivado: la CSP con nonce exige render por petición.
- Sin `drizzle-kit` (traía vulnerabilidades y las migraciones son SQL a mano).

## Hechos de Amplify Gen 3 comprobados en la documentación oficial

- La conexión directa a Postgres entra como **`amplify_admin`, que se salta la RLS**. "Como el usuario" solo está documentado vía Data API (PostgREST, esquema `public`).
- `auth.uid()` devuelve **`text`**: las columnas de usuario son `text references auth."user"(id) on delete cascade`.
- Migraciones: `migrations/<14 dígitos UTC>_<desc>.sql`, se aplican en `deploy` antes del build; no editar una ya aplicada; no hay rollback.
- Sesión en servidor: `createServerAuth` de `@aws-amplifygen3/auth-js/server`; el cliente del navegador necesita `sessionStore: 'cookie'`.
- Google: redirect URI `<backend URL>/auth/callback/google`, una por backend. Secreto con `aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND`.
- Límites: route handlers 60 s, body 6 MB, statement timeout de `authenticated` 8 s. Basic: pausa tras 7 días sin uso (qué cuenta como uso: no documentado).
- `local run` rechaza comas finales en `amplify.jsonc`.
- Conector de BD: `createDatabaseConnector().pgConfig()` (tokens IAM de corta vida). Ya usado en `src/infrastructure/db/pool.ts`.

## Pendiente de comprobar

- Si `amplify_admin` puede hacer `SET ROLE authenticated` y cómo está definido `auth.uid()` por dentro (spike).
- Si el `SELECT 1` diario evita la pausa de 7 días.
- Vitest falló dos veces en la primera ejecución tras crear tests nuevos (`Cannot read properties of undefined (reading 'config')`); no se ha podido reproducir.
- `docs/contexto.md` está desactualizado en dos puntos: Amplify sí tiene tareas programadas (Lambda + EventBridge), y Blurt **no** tiene cola offline en IndexedDB (solo un aviso de "sin conexión"; la cola de Reverso se hizo desde cero).

## Lo que necesita David

1. AWS CLI v2 (última) + `aws login`; Docker Desktop o Finch; `aws agent-toolkit add-skill --skill-name aws-amplify`.
2. App de Amplify en `eu-west-1` (o que la cree Claude con `aws amplifygen3 create`).
3. Cliente OAuth de Google con las redirect URIs que dé Claude.
4. Rol IAM con OIDC para GitHub Actions → secreto `AWS_DEPLOY_ROLE_ARN`; variable `AMPLIFY_DEPLOY_ENABLED=true`.
5. `CRON_SECRET` (≥ 32 caracteres) en Amplify y en GitHub, más `PRODUCTION_APP_URL`.
6. Versión (y texto o URL) de la política de privacidad.

## Siguientes pasos, en orden

1. `aws amplifygen3 local init --type fullstack` sobre el repo existente (revisar qué cambia en `amplify.jsonc` y `package.json`).
2. Spike de RLS + ADR `docs/adr/0001-acceso-datos-rls.md`.
3. Migración inicial con los 10 cambios al esquema del plan + tests de RLS (A no ve datos de B).
4. Seed: ≥ 50 deportes con `fit_sport`/`fit_sub_sport` verificados en el FIT SDK, ejercicios de fuerza y plan `free`.
5. Auth con consentimiento obligatorio (puerta en `proxy.ts`), perfil, exportar, borrar cuenta.
6. `/api/sync` en el servidor (Zod por entidad, dueño desde la sesión, anti-IDOR). Al cerrar sesión: `CLEAR_USER_CACHE` al service worker y vaciar el outbox.
7. Revisión de seguridad (`reverso-security`, `/security-review`, Semgrep, `npm audit`) y push.


## Plan aprobado: Estructura de carpetas

```
migrations/                     SQL versionado (Amplify lo exige en la raíz)
amplify.jsonc
src/
  domain/                       sin Next, Drizzle ni Amplify
    shared/                     Id, LocalDate, errores de dominio
    account/                    Profile, Consent (versión vigente), reglas de alta
    sports/                     Sport, familia → color, plantillas
    (Fase 1: sessions/, activities/, capture/, metrics/ Pace, Duration)
  application/
    ports/                      ProfileRepository, ConsentRepository, SportCatalog,
                                AccountEraser, DataExporter, AuthSession, Clock
    account/                    CompleteSignup, GetProfile, UpdatePreferences,
                                SetUserSports, ExportMyData, DeleteMyAccount
    sync/                       ApplyClientChanges (idempotente, anti-IDOR)
  infrastructure/
    db/                         client.ts (pool + withUserTx), schema/*.ts (Drizzle), repos/
    auth/                       amplify-auth.adapter.ts (createServerAuth)
    (Fase 1: llm/, transcription/, garmin/, fit-parser/)
  app/                          Next.js App Router
    (auth)/registro, (auth)/entrar
    (app)/calendario, perfil, …
    api/cron/keepalive/route.ts, api/sync/route.ts, api/me/export/route.ts
    composition.ts              único sitio que conecta casos de uso con adaptadores
  ui/                           tokens.css + Nav, Card, Chip, Tile, Badge, Button
  client/                       solo navegador: offline/ (outbox IndexedDB, sync), sw-register
public/                         manifest.webmanifest, iconos, sw.js
e2e/                            Playwright
.github/workflows/              ci.yml, deploy.yml, keepalive.yml
docs/adr/                       decisiones (0001 acceso a datos y RLS)
```

## Plan aprobado: Migración inicial (`migrations/2026121…_initial_schema.sql`)

Todas las tablas de `docs/modelo-datos.md` + RLS + `can_access_athlete`. Cambios que propongo al esquema:

1. **IDs de usuario como `text`** (`athlete_id`, `user_id`, `owner_user_id`, `created_by_user_id`) con `references auth."user"(id) on delete cascade`. Motivo: `auth.uid()` es `text` y así el borrado de cuenta es una cascada real. Las entidades siguen con `uuid` (generado en el cliente).
2. **Tablas en un esquema propio `app`**, no en `public` (si el spike obliga a usar la Data API, van a `public`). Motivo: la Data API expone `public` con la clave publicable; si no la usamos, sacar las tablas de ahí elimina una superficie de ataque entera. RLS se activa y se fuerza (`force row level security`) a mano en cada tabla.
3. **`integration_accounts` y los contadores internos en esquema `private`**, sin `grant` a `authenticated`. Motivo: tokens cifrados fuera de cualquier API.
4. **`can_access_athlete(p_athlete_id text, p_mode text, p_table text)`**: `security definer`, `stable`, `search_path` fijo. Se añade el parámetro de tabla porque el pseudocódigo usa `<tabla>` (el coach solo escribe `planned_sessions`). La rama de equipos queda escrita y sin uso.
5. **`created_at`/`updated_at` en todas las tablas** (faltan en bloques, reps, series, periodos, reglas, consentimientos) + trigger genérico `set_updated_at`. Motivo: convención del propio documento y "gana la última edición" en la sincronización offline.
6. **Sin las vistas `session_outcomes` y `goal_progress` en esta migración.** Motivo: CLAUDE.md pone esas reglas en `domain/` como funciones puras con tests; tenerlas además en SQL duplica la regla. Se decide en Fase 1/3 si hace falta una vista para reportes.
7. **Tablas nuevas**: `private.rate_limits` (ventana fija por usuario/IP, lo pide la skill de seguridad) y `private.ai_budget` (tope de gasto global mensual, el kill switch de `contexto.md` §8b).
8. **`capture_entries`**: `status` añade `processing` y `failed`; `parsed` puede ser nulo (nota pendiente offline); `error`, `local_date` y `timezone`. Motivo: `contexto.md` §5d ("pendiente de procesar").
9. **`CHECK` de rangos** (RPE y sensaciones 1–10, distancias/tiempos ≥ 0 con máximo, notas ≤ 2.000, transcripción ≤ 10.000) y **únicos**: `consents (user_id, kind, version)`, `sports (slug) where owner_user_id is null`, `sports (owner_user_id, slug)`.
10. **Índices** `(athlete_id, local_date) where deleted_at is null` en `planned_sessions` y `activities`; FKs indexadas.

Políticas: `select/insert/update/delete` por tabla con `using` + `with check` (la documentación avisa de que el `update` necesita los dos), basadas en `can_access_athlete`; tablas hijas (`activity_blocks`, `activity_reps`, `strength_sets`, `goal_milestones`) vía su padre. `sports`/`strength_exercises`: lectura de los del sistema + propios.

Seed (migración de datos aparte): ≥ 50 deportes con familia, plantilla y `fit_sport`/`fit_sub_sport`; ~40 ejercicios de fuerza; plan `free` con cuotas en datos.
