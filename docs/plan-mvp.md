# Plan del MVP

Cuando el MVP esté listo, Jorge lo prueba. Su historial en papel (sept–nov) se carga a mano a partir de las fotos (seed para su usuario).

Usuarios de prueba: Jorge (Garmin Forerunner 265, triatlón) y David (boxeo, gimnasio; Huawei).
Casos reales: 10K Valencia (10/01/2027, sub 48:00) y Media de Castelló (31/01/2027, sub 1:55). Sirven para cargar datos y probar los reportes y los objetivos, aunque la app no llegue a tiempo para preparar las carreras.

## Pantallas por fase

Cada pantalla se hace en su fase, con su interactividad real y los estados vacío, cargando y error. Referencia visual en `docs/design/stitch/`; antes de empezar, mirar "Pendiente de decidir" en `docs/design.md`.

| Pantalla | Fase | Interactividad |
|---|---|---|
| Crear cuenta (08), Perfil (09) | 0 | Mostrar contraseña, deportes, preferencias, exportar y borrar |
| Calendario (01a, 01b) | 1 | Detalle al tocar un día, Mes/Semana, mover sesiones, periodos de viaje y vacaciones |
| Ficha de sesión (02) | 1 | Editar, notas, motivo de no hecha |
| Registro por voz (03) | 1 | Cada dato se corrige en una hoja inferior |
| Gimnasio (04) | 1 | Series editables, añadir ejercicio |
| Reportes (06b) | 2 | Periodo y bloques |
| Objetivos (05) | 3 | Crear, editar, hitos |
| Coach (07) | 3 | Añadir propuestas al calendario |

## Fase 0: base (primera sesión de trabajo)

- [ ] Proyecto Next.js + TypeScript + Amplify (región UE), con CI y entornos preview/producción.
- [ ] Auth: Google + email y contraseña (Better Auth de Amplify), tabla `profiles` y pantalla de registro con consentimiento obligatorio (`consents`).
- [ ] Perfil: mis deportes, conexiones, preferencias, uso del coach, exportar datos, borrar cuenta, cerrar sesión.
- [ ] PWA: manifest, service worker, caché del calendario y cola offline en IndexedDB con sincronización.
- [ ] Migración inicial completa de `docs/modelo-datos.md` (todas las tablas, aunque algunas no se usen aún) + RLS + `can_access_athlete`.
- [ ] Seed: catálogo de deportes (≥ 50) y ejercicios de fuerza básicos; plan `free`.
- [x] Tailwind con los tokens de `docs/design.md`, componentes base, layout (4 pestañas abajo, lateral en escritorio) y estados vacío, cargando y error.
- [x] Aspecto de Crear cuenta, Entrar, recuperación, consentimiento y Perfil (lo que ya funciona).
- [x] Indicador de "pendiente de sincronizar" en el marco de la app.
- [ ] Workflow de GitHub Actions: keep-alive diario contra `/api/cron/keepalive`.

## Fase 1: calendario y registro (el núcleo)

- [ ] Calendario mensual y semanal con plan/realidad, estados derivados y periodos fuera.
- [ ] Crear, editar, mover y borrar sesiones planificadas (detalle opcional).
- [ ] Registrar actividad con el formulario según la plantilla del deporte (resistencia con bloques y parciales, fuerza, bloques, básico).
- [ ] Ficha de sesión: plan frente a hecho, gráfica de parciales y notas.
- [ ] Marcar como no hecha con motivo.
- [ ] Periodos (vacaciones, viajes) y reglas de descanso.
- [ ] **Captura por voz o texto**: transcripción → extracción con LLM → pantalla "Lo que he entendido" → guardar. Reutilizar el patrón de Blurt.
- [ ] Importar archivos .FIT/GPX.
- [ ] Garmin (API Personal) + sincronización por cron; enlazar la actividad importada con la planificada del día.

## Fase 2: reportes y deportes

- [ ] Importar historial desde el archivo de exportación de Strava/Garmin (zip con .fit/.gpx/.csv), sin duplicados.

- [ ] Reportes por semana, mes y 6 meses: volumen por deporte, cumplimiento del plan, motivos de las no hechas, carga semanal.
- [ ] Deportes personalizados y elección de deportes principales.
- [ ] Progresión de cargas en fuerza.

## Fase 3: objetivos y coach

- [ ] Objetivos con hitos, barra de progreso y estado en línea / por debajo / por encima.
- [ ] Chat del coach con herramientas sobre la BD, propuestas aceptables y límites.
- [ ] Cuotas de IA por plan, registro en `ai_usage` y tope de gasto global.

## Fase 4: más adelante

Equipos y entrenadores (UI), más relojes (Huawei, Apple vía app), app empaquetada en tiendas, mensajes proactivos (WhatsApp/Telegram), pagos.
