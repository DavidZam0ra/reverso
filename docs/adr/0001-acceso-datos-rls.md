# ADR 0001: Acceso a datos de usuario por la Data API

- **Estado**: aceptado
- **Fecha**: 17/12/2026

## Contexto

Las consultas de usuario tienen que respetar la RLS. Había dos opciones:

- **A (preferida)**: Drizzle por conexión directa, con `set local role authenticated` y la identidad del usuario en cada transacción. Tablas en un esquema `app`, fuera de la Data API.
- **B (alternativa ya acordada)**: la Data API de Amplify (PostgREST) con el token del usuario. Tablas en `public`.

Filtrar solo en la aplicación estaba descartado.

## Qué se comprobó

En el entorno local de Amplify Gen 3 (imagen 1.2.1, PostgreSQL 17.12). No se ha probado en un backend desplegado; la documentación de AWS describe la misma restricción para ambos.

### Opción A: no es posible

| Prueba, conectados como `amplify_admin` | Resultado |
|---|---|
| `set local role authenticated` | `42501: permission denied to set role "authenticated"` |
| `grant authenticated to amplify_admin` | `42501: permission denied to grant role` |
| `create role …` | `42501: permission denied to create role` |
| Leer una tabla con `force row level security` y los claims de A | Devuelve las filas de A y de B |

`amplify_admin` tiene `BYPASSRLS`, que se impone también a `force row level security`. `auth.uid()` sí devuelve el usuario si se fija `request.jwt.claims` (lee `claims ->> 'sub'`, como `text`), pero no sirve de nada mientras la RLS no se aplique.

### Opción B: funciona

Con dos usuarios reales, A y B, y una tabla con una política por operación:

- A crea una fila con un ID generado en el cliente y la lee.
- B no puede leerla, cambiarla ni borrarla, ni crear filas a nombre de A, ni reutilizar su ID.
- A no puede ceder una fila suya a B. Sin sesión, la respuesta es `401`.
- Una función `security invoker` llamada por `/rest/rpc` aplica varios cambios de forma atómica y respeta la RLS.

## Decisión

Las consultas de usuario van por la Data API con el token de su sesión, desde el servidor de Next.js. La conexión directa queda para trabajos del backend (cron, tokens de integraciones, contadores internos) y filtra siempre por `athlete_id`.

## Consecuencias

- **Las tablas de usuario van en `public`.** Las internas (`integration_accounts`, `rate_limits`, `ai_budget`) van en `private`, sin permisos para `authenticated`.
- **La base de datos es la última barrera, no Zod.** Quien tenga sesión puede llamar a la Data API sin pasar por nuestro servidor. Los límites importantes se repiten como `CHECK`, y lo que el usuario no debe escribir (`subscriptions`, `ai_usage`, `plans`) solo recibe `grant select`.
- **No hay transacciones de varias peticiones.** Lo que deba ser atómico, como un lote de `/api/sync`, va en una función `security invoker`.
- **`can_access_athlete` va en `private`**, con `search_path` vacío y `execute` solo para `authenticated`.
- **Errores menos precisos**: un ID repetido, una restricción y un rechazo de la RLS devuelven el mismo `409 WRITE_CONFLICT`. Los casos de uso no pueden distinguirlos por el código.
- **Máximo de 1.000 filas por lectura**: los listados se paginan.
- **Drizzle** se queda solo para los trabajos del backend. Los repositorios de usuario implementan los mismos puertos con el cliente de Amplify, así que el dominio y los casos de uso no cambian.
- **Los tests de RLS van por la Data API con dos usuarios.** Por SQL directo no valen, porque `amplify_admin` se salta la RLS.
