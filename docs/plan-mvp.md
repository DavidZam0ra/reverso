# Plan del MVP

Cuando el MVP esté listo, Jorge lo prueba. Su historial en papel (sept–nov) se carga a mano a partir de las fotos (seed para su usuario).

Usuarios de prueba: Jorge (Garmin Forerunner 265, triatlón) y David (boxeo, gimnasio; Huawei).
Casos reales: 10K Valencia (10/01/2027, sub 48:00) y Media de Castelló (31/01/2027, sub 1:55). Sirven para cargar datos y probar los reportes y los objetivos, aunque la app no llegue a tiempo para preparar las carreras.

## Fase 0: base (primera sesión de trabajo)

- [ ] Proyecto Next.js + TypeScript + Amplify (región UE), con CI y entornos preview/producción.
- [ ] Auth: Google + email y contraseña (Better Auth de Amplify), tabla `profiles` y pantalla de registro con consentimiento obligatorio (`consents`).
- [ ] Perfil: mis deportes, conexiones, preferencias, uso del coach, exportar datos, borrar cuenta, cerrar sesión.
- [ ] PWA: manifest, service worker, caché del calendario y cola offline en IndexedDB con sincronización.
- [ ] Migración inicial completa de `docs/modelo-datos.md` (todas las tablas, aunque algunas no se usen aún) + RLS + `can_access_athlete`.
- [ ] Seed: catálogo de deportes (≥ 50) y ejercicios de fuerza básicos; plan `free`.
- [ ] Tokens y componentes base de `docs/diseno.md`: navegación, tarjeta, chip, tile, badge.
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
