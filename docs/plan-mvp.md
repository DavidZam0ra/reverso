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

- [x] Proyecto Next.js + TypeScript + Amplify (región UE), con CI.
- [ ] Primer despliegue en preview y producción (depende de David: `docs/pendiente-david.md`).
- [x] Auth con email y contraseña (Better Auth de Amplify), tabla `profiles` y consentimiento obligatorio (`consents`).
- [ ] Auth con Google: el código está hecho y el botón oculto hasta tener credenciales. Falta probarlo con Google de verdad.
- [x] Perfil: mis deportes, preferencias, uso del coach, exportar datos (JSON), borrar cuenta, cerrar sesión. Las conexiones salen como "Próximamente".
- [x] PWA: manifest, service worker, caché del calendario y cola offline en IndexedDB con sincronización.
- [x] Migración inicial completa de `docs/modelo-datos.md` (todas las tablas, aunque algunas no se usen aún) + RLS + `can_access_athlete`.
- [x] Seed: catálogo de deportes (≥ 50) y ejercicios de fuerza básicos; plan `free`.
- [x] Tailwind con los tokens de `docs/design.md`, componentes base, layout (4 pestañas abajo, lateral en escritorio) y estados vacío, cargando y error.
- [x] Aspecto de Crear cuenta, Entrar, recuperación, consentimiento y Perfil (lo que ya funciona).
- [x] Indicador de "pendiente de sincronizar" en el marco de la app.
- [x] Workflow de GitHub Actions: keep-alive diario contra `/api/cron/keepalive` (se activa al poner sus dos secretos).

## Fase 1: calendario y registro (el núcleo)

- [x] Calendario mensual y semanal con plan/realidad, estados derivados y periodos fuera.
- [x] Crear, editar, mover y borrar sesiones planificadas (detalle opcional).
- [x] Registrar actividad con el formulario según la plantilla del deporte (resistencia con bloques y parciales, fuerza, bloques, básico).
- [x] Ficha de sesión: plan frente a hecho, gráfica de parciales y notas.
- [x] Marcar como no hecha con motivo.
- [x] Periodos (vacaciones, viajes) y reglas de descanso.
- [x] **Captura por voz o texto**: transcripción → extracción con LLM → "Lo que he entendido" → guardar. Probada con un servicio falso; falta probarla con Groq de verdad (`GROQ_API_KEY`).
- [x] Importar archivos .FIT, .GPX y .TCX (lector propio: la licencia del SDK de Garmin obliga a quien lo usa).
- [x] Registrar y planificar sin cobertura: añadir esas entidades a `/api/sync` y a `apply_client_changes`.
- [x] Exportar también los entrenamientos en CSV.
- [ ] Garmin (API Personal) + sincronización por cron; enlazar la actividad importada con la planificada del día. Al borrar la cuenta hay que revocar el acceso (`AmplifyAccountEraser`).

## Fase 2: reportes y deportes

- [x] Importar historial desde el zip de exportación de Garmin (o cualquier zip con .fit/.gpx/.tcx), sin duplicados y en el propio móvil. Pendiente: el .csv y nombrar Strava (decisión de David).

- [x] Reportes por semana, mes, 6 meses y año: evolución del ritmo, horas frente al periodo anterior, mejores marcas, volumen por deporte, cumplimiento del plan, motivos de las no hechas, carga semanal.
- [x] Deportes personalizados y elección de deportes principales.
- [x] Progresión de cargas en fuerza.

## Fase 3: objetivos y coach

- [x] Objetivos con hitos, barra de progreso y estado en línea / por debajo / por encima.
- [x] Chat del coach con herramientas sobre la BD, propuestas aceptables y límites.
- [x] Cuotas de IA por plan, registro en `ai_usage` y tope de gasto global.

## Fase 4: más adelante

Equipos y entrenadores (UI), más relojes (Huawei, Apple vía app), app empaquetada en tiendas, mensajes proactivos (WhatsApp/Telegram), pagos.
