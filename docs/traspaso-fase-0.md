# Traspaso: Fase 0 (17/12/2026)

El código de la Fase 0 está hecho en la rama `feat/phase-0-backend`, sin push. Lo que queda depende de David: `docs/pendiente-david.md`.

## Cómo funciona lo último

- **Perfil** (`src/app/(app)/perfil/`): deportes y preferencias se guardan primero en el móvil (`saveChange`) y se suben por `/api/sync`. `useLocalEdits` enseña los cambios aunque no haya cobertura.
- **Sincronización**: `POST /api/sync` → `applyClientChanges` (valida cada cambio por separado) → función SQL `apply_client_changes` (`security invoker`, gana la última edición). El dueño sale de la sesión. `accountId` solo evita que, en un móvil compartido, otra persona suba los cambios de quien lo usó antes.
- **Añadir una entidad a la sincronización**: `SYNC_ENTITIES`, su esquema en `apply-client-changes.ts`, su tipo en el puerto `ClientChangeStore`, `toRow` y una migración nueva con la función.
- **Quitar un deporte** pone `deleted_at`; no se borra la fila. Sin esa marca, un cambio antiguo de otro dispositivo lo traería de vuelta.
- **Exportar**: `GET /api/me/export`, en JSON y por páginas. Un test compara `PERSONAL_TABLES` con el esquema: si añades una tabla con datos del usuario, falla hasta que la incluyas.
- **Borrar la cuenta**: pide la contraseña (o escribir BORRAR si solo entra con Google) y borra en cascada.
- **Google**: el botón aparece solo cuando `/auth/methods` del backend lo incluye. La respuesta de Google llega a `/` y `proxy.ts` la manda a `/api/auth/google`. Probado con respuestas simuladas, **no con Google de verdad**.

## Al configurar Google, comprobar

1. Entrar con una cuenta nueva, cancelar a medias y volver a entrar.
2. Entrar con Google usando un email que ya tiene cuenta con contraseña, confirmada y sin confirmar. Si la cuenta estaba sin confirmar, la contraseña antigua no debe seguir sirviendo: podría haberla creado otra persona.
3. Borrar una cuenta que solo entra con Google.

## Tests

| Qué | Comando | Necesita |
|---|---|---|
| Unitarios | `npm test` | Nada |
| Permisos de la BD y sincronización | `npm run test:rls` | `aws amplifygen3 local run` |
| Cuenta y perfil | `E2E_BASE_URL=http://localhost:3000 npx playwright test account profile --workers=1` | Lo anterior y `npm run dev` |
| Resto de navegador | `npm run test:e2e` | Nada; los de cuenta se saltan sin backend |

## Decisiones tomadas (no volver a preguntar)

- **Acceso a datos**: Data API con el token del usuario, tablas en `public`. El spike descartó Drizzle con `set local role` (17/12/2026): ver `docs/adr/0001-acceso-datos-rls.md`.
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

- Si el `SELECT 1` diario evita la pausa de 7 días.
- `docs/contexto.md` está desactualizado en dos puntos: Amplify sí tiene tareas programadas (Lambda + EventBridge), y Blurt **no** tiene cola offline en IndexedDB (la de Reverso se hizo desde cero).
- Vitest puede fallar con `Cannot read properties of undefined (reading 'config')` si la ruta de trabajo empieza por `d:` en minúscula.
