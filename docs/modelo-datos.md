# Modelo de datos (PostgreSQL)

> Borrador v1 para Claude Code. Se implementa con migraciones SQL versionadas en el repo.
> Objetivo: **un esquema estable desde el día 1**. Hoy la app es para el usuario individual, pero el modelo ya soporta **equipos, entrenadores y planes de pago**, para no rehacerlo después. Lo que no toca todavía tiene tablas o columnas preparadas, pero **sin UI ni lógica**.

## Convenciones

- IDs `uuid` (v7 si está disponible; si no, `gen_random_uuid()`). Las entidades que se crean en el móvil (actividades, sesiones, capturas) llevan **ID generado en el cliente**, para que la sincronización offline sea idempotente.
- Fechas: `timestamptz` para instantes. `local_date date` + `timezone text` para lo que pertenece a un día del calendario del usuario.
- Unidades SI en BD: metros, segundos, kg. Los ritmos (min/km, min/100 m) se **calculan**, no se guardan como texto.
- Toda tabla: `created_at`, `updated_at`. Las que se editan sin conexión llevan también `edited_at`: cuándo hizo el usuario el cambio en el móvil. Al sincronizar gana el `edited_at` más reciente; `updated_at` solo dice cuándo llegó al servidor. Las entidades editables por el usuario: `deleted_at` (borrado lógico, principio 100% editable con posibilidad de deshacer).
- **Propiedad de los datos**: los datos deportivos pertenecen al **atleta** (`athlete_id` = usuario), nunca a un equipo. Un equipo solo obtiene acceso.
- IDs de usuario: `text`, con referencia a `auth."user"(id)` y borrado en cascada.
- Las tablas de usuario van en `public`; las internas (`integration_accounts`, `rate_limits`, `ai_budget`), en `private`, que la Data API no sirve. Ver `docs/adr/0001-acceso-datos-rls.md`.
- Un enlace entre registros (actividad → sesión planificada, sesión → objetivo…) solo puede apuntar a registros del mismo atleta: lo garantiza la BD.
- Ritmos objetivo: siempre en segundos por km (`target_pace_s_per_km`). En natación se muestran por 100 m.
- RLS en todas las tablas con datos de usuario. Acceso mediante una función `private.can_access_athlete(athlete_id, mode, tabla)` (ver final).
- Enums como `text` + `CHECK`, o tablas de catálogo cuando el usuario pueda ampliarlos.

## 1. Identidad, equipos y planes

```
profiles            (user_id PK → auth user, display_name, locale 'es', timezone, units 'metric',
                     hr_max?, hr_rest?, created_at, updated_at)

organizations       (id, name, kind: 'team'|'club'|'coaching', owner_user_id, plan_id, created_at)   -- FUTURO
memberships         (id, org_id, user_id, role: 'owner'|'coach'|'athlete',
                     shares_data bool default false,      -- el atleta da permiso explícito
                     status: 'invited'|'active'|'left', created_at)                                   -- FUTURO

plans               (id, code: 'free'|..., name, ai_monthly_quota_tokens, ai_monthly_quota_requests,
                     features jsonb, active bool)
subscriptions       (id, user_id?, org_id?  -- uno de los dos --, plan_id, status, current_period_start,
                     current_period_end, provider?, provider_ref?)                                     -- todos 'free' al empezar
```

consents           (id, user_id, kind: 'privacy_policy'|'health_data'|'marketing',
                     version, accepted_at, revoked_at?)                                              -- obligatorio al registrarse

Al registrarse (Google o email y contraseña), el usuario acepta la política (fila en `consents`) y recibe una suscripción `free`.
**Borrar cuenta** = borrado real en cascada de todos sus datos + revocar `integration_accounts`. **Exportar** = todos sus datos en CSV/JSON. Las cuotas y features se leen de `plans`, nunca del código.

## 2. Catálogo de deportes

```
sports              (id, slug, name_es, name_en, icon,
                     family: 'water'|'cycling'|'running'|'strength'|'combat'|'racket'|'team'|'mind_body'|'mountain'|'other',
                     color?,                               -- null = color de su familia (ver docs/design.md)
                     template: 'endurance'|'strength'|'blocks'|'basic',
                     fit_sport?, fit_sub_sport?,           -- para mapear lo importado del reloj; nombres del FIT SDK de JavaScript (camelCase)
                     load_factor numeric default 1.0,
                     extra_fields jsonb,                   -- p. ej. golf: [{key:'holes',type:'int'}]
                     owner_user_id?,                       -- null = deporte del sistema; si no, personalizado
                     is_active bool)
user_sports         (user_id, sport_id, is_primary bool, color_override?, edited_at, deleted_at?, PRIMARY KEY (user_id, sport_id))
strength_exercises  (id, slug, name_es, name_en, muscle_group?, owner_user_id?)                          -- catálogo ampliable
```

Seed inicial: ~50–70 deportes (ver `docs/contexto.md` §5c), alineados con los sport/sub_sport del formato FIT.

## 3. Calendario: plan, realidad y días especiales

```
planned_sessions    (id, athlete_id, local_date, position int,         -- orden dentro del día
                     sport_id, subtype?,                                 -- 'series','easy','tecnica','long'...
                     title?, structure jsonb?,                           -- bloques/series objetivo (opcional: detalle progresivo)
                     target_duration_s?, target_distance_m?, target_pace_s_per_km?, target_intensity?,
                     notes?, goal_id?,
                     source: 'manual'|'ai_suggestion'|'coach'|'template',
                     created_by_user_id,                                 -- el atleta o, en el futuro, su entrenador
                     outcome_override?: 'done'|'partial'|'modified'|'missed',     -- el usuario puede forzar el estado
                     outcome_reason?, outcome_reason_category?:  -- por qué no se hizo o se quedó en parte
                                              'work'|'tired'|'health'|'weather'|'social'|'other',
                     deleted_at?, created_at, updated_at)

activities          (id, athlete_id, planned_session_id?,               -- null = sesión "extra"
                     sport_id, subtype?, title?,
                     started_at?, local_date, timezone,
                     duration_s?, moving_time_s?, distance_m?, elevation_gain_m?,
                     avg_hr?, max_hr?, rpe? (1–10), feeling? (1–10),
                     load?,                                              -- calculada: RPE de sesión × min, o desde FC
                     notes?, extra jsonb?,                               -- campos propios del deporte (hoyos, rounds…)
                     source: 'manual'|'voice'|'text'|'fit_upload'|'garmin'|'huawei'|'apple',
                     external_id?, raw_import_id?,
                     is_pr bool default false,
                     deleted_at?, created_at, updated_at,
                     UNIQUE (athlete_id, source, external_id))

activity_blocks     (id, activity_id, position, kind: 'warmup'|'main'|'cooldown'|'custom',
                     label?,                                             -- "5×1000", "3 asaltos saco", "escalera 50-300"
                     target_reps?, target_distance_m?, target_duration_s?, target_pace_s_per_km?,
                     equipment text[]?,                                  -- 'pull_buoy','snorkel','paddles','fins','board'
                     rest_s?, intensity?, notes?)

activity_reps       (id, block_id, position,                             -- cada repetición / parcial real
                     distance_m?, duration_s?, avg_hr?, max_hr?, notes?)

strength_sets       (id, activity_id, exercise_id, position, set_index,
                     reps?, weight_kg?, duration_s?, rpe?, rest_s?, notes?)

calendar_periods    (id, athlete_id, start_date, end_date,
                     kind: 'vacation'|'travel'|'unavailable'|'other',
                     label?, notes?, deleted_at?)                         -- "Madrid", "Camino de Santiago"

rest_rules          (id, athlete_id, weekdays int[],                     -- 1=lunes … 7=domingo
                     kind: 'rest'|'recovery', valid_from, valid_to?, deleted_at?)
```

### Estado de cada sesión (función pura en `src/domain/sessions/`)

Se **deriva**, no se guarda, salvo `outcome_override`:

| Estado | Regla |
|---|---|
| `done` | planned con activity enlazada y sin desviación relevante |
| `partial` | Se hizo menos de lo previsto: más de un 10 % menos de distancia (o de duración, si el plan no tiene distancia), o menos repeticiones. En la UI, «En parte», con un mensaje que anima y nunca como un reproche |
| `modified` | Se hizo algo distinto: otro deporte, otro día, o más distancia, duración o repeticiones de lo previsto |
| `missed` | planned sin activity, fecha pasada (con o sin `outcome_reason`) |
| `planned` | planned sin activity, fecha futura |
| `extra` | activity sin planned_session |

Otro deporte siempre es `modified`; en lo demás, hacer menos (`partial`) pesa más que cambiar de día. Solo se compara lo que se conoce en los dos lados. Si hay varias actividades enlazadas (el reloj partió el entreno), se suman.

Los días dentro de `calendar_periods` o que coinciden con `rest_rules` **no cuentan como incumplimiento**.

## 4. Objetivos

```
goals               (id, athlete_id, sport_id, name,                     -- "10K Valencia"
                     event_date, distance_m?, target_time_s?, target_pace_s_per_km?,
                     priority: 'main'|'secondary', status: 'active'|'achieved'|'missed'|'archived',
                     result_time_s?, start_date,                         -- inicio del plan (para la barra)
                     created_at, updated_at, deleted_at?)

goal_milestones     (id, goal_id, due_date?, description,                -- "3×2000 a 4'48""
                     criteria jsonb?, achieved_at?, activity_id?)
```

- Las `planned_sessions` del plan llevan `goal_id`.
- Progreso del objetivo (función pura en `domain/`, no una vista): % del camino = Σ valor de las sesiones del objetivo (done = 1, partial y modified = 0,5, missed = 0; las clave pesan más) / total planificado. Sin penalizar periodos ni descansos.
- `on_track` (`'on_track'|'behind'|'ahead'`): se calcula aparte, con los hitos y los ritmos recientes. Nunca se muestra como "% de probabilidad".

## 5. Integraciones e importación

```
integration_accounts (id, user_id, provider: 'garmin'|'huawei'|'apple',
                      external_user_id, access_token_enc, refresh_token_enc, token_expires_at,
                      scopes text[], status: 'active'|'revoked'|'error', last_sync_at, created_at)

raw_imports          (id, user_id, provider, external_id, kind: 'fit'|'gpx'|'tcx'|'json',
                      payload jsonb?, file_key?,                         -- el .FIT se procesa en memoria; guardar solo si hace falta
                      received_at, processed_at?, activity_id?, error?)
```

El original importado se conserva en `raw_imports` y el usuario edita `activities`. Así se puede resincronizar o auditar.

## 6. Entrada por voz/texto

```
capture_entries      (id, user_id, input: 'voice'|'text', transcript?,    -- el audio NO se guarda
                      parsed jsonb?, status: 'pending'|'processing'|'failed'|'confirmed'|'discarded',
                      error?, local_date, timezone,
                      activity_id?, planned_session_id?, created_at)
```

## 7. IA: coach, uso y cuotas

```
ai_conversations     (id, user_id, title?, created_at)
ai_messages          (id, conversation_id, role: 'user'|'assistant'|'tool', content, tool_calls jsonb?, created_at)
ai_suggestions       (id, athlete_id, kind: 'session'|'plan_change'|'goal',
                      payload jsonb, status: 'proposed'|'accepted'|'rejected',
                      planned_session_id?, created_at)
ai_usage             (id, user_id, org_id?, feature: 'parse'|'coach'|'report'|'transcribe',
                      provider, model, input_tokens, output_tokens, audio_seconds?,
                      cost_usd_est numeric, created_at)
```

```
private.ai_budget    (month PK, limit_usd, spent_usd)                       -- tope de gasto global del mes
private.rate_limits  (key, window_start, hits)                              -- ventana fija por usuario o IP
```

Antes de cada llamada al LLM: comprobar la cuota del plan (`ai_usage` del periodo frente a `plans`) y el tope de gasto global. Si se supera, se responde con un error claro y **el resto de la app sigue funcionando**.

## 8. Acceso (RLS)

```sql
-- Pseudocódigo
can_access_athlete(athlete_id, mode, tabla) :=
     athlete_id = auth.uid()
  OR EXISTS (                                   -- FUTURO: entrenador del mismo equipo, con permiso del atleta
       SELECT 1 FROM memberships c JOIN memberships a ON a.org_id = c.org_id
       WHERE c.user_id = auth.uid() AND c.role IN ('owner','coach') AND c.status = 'active'
         AND a.user_id = athlete_id AND a.role = 'athlete' AND a.status = 'active' AND a.shares_data
         AND (mode = 'read' OR <tabla> = 'planned_sessions'))   -- el coach solo escribe planes
```

- Hoy solo se cumple la primera condición. La segunda queda escrita para el futuro.
- `ai_usage`, `subscriptions` y `plans`: el usuario solo puede leerlos. Los escribe el backend.
- `integration_accounts`: solo el backend.
- `npm run test:rls` comprueba el aislamiento entre usuarios con el backend local en marcha.
- Los tokens de integraciones van cifrados y nunca se exponen a la API pública de datos.
