# Contexto del proyecto — "Reverso" (nombre en clave provisional)

> **Reverso** es un nombre de trabajo, no el nombre comercial: viene del "reverso de la hoja", donde Jorge apunta el detalle de cada entreno. Se usa para el repo, los paquetes y el código. El nombre final se decidirá más adelante.

> Documento de contexto para Claude Code / CLAUDE.md. Borrador v0.1 (15/12/2026).
> Fuentes: conversación entre David y Jorge, 6 fotos del registro en papel de Jorge (sept–nov 2026).
>
> - Resumen del audio de Jorge (vía David). Jorge contará más detalles más adelante.

## 1. Origen y problema

- Jorge es triatleta amateur (natación, bici, carrera) y apunta sus entrenamientos **a mano en papel**.
- Strava gratis se le queda corto: no le da reportes útiles (semanales, mensuales, semestrales) y no quiere pagar Strava.
- No tiene entrenador personal porque es caro. La natación es su punto débil: a las pocas semanas se queda sin ideas de ejercicios.
- Quiere:
  1. **Registrar** sus entrenamientos de forma cómoda.
  2. **Ver reportes** de su evolución (semana, mes, 6 meses) por deporte.
  3. Un **agente de IA tipo entrenador** que, a partir de sus datos (historial, ritmos, FC, objetivos, competiciones próximas), le recomiende los próximos entrenamientos.

## 1b. Lo que pide Jorge (audio, 15/12/2026) — núcleo del MVP

Esto es **lo básico**, lo que ya hace en papel y quiere en la app:

1. **Vista de calendario mensual como su hoja de papel**: ver el mes entero de un vistazo, con lo que toca o ha hecho cada día.
2. **Programar actividades** en el calendario (planificación).
3. **Marcarlas como cumplidas o no cumplidas**.
4. **Diferenciar lo programado de lo hecho**: comparar plan vs. realidad (qué se planificó, qué se hizo de verdad, qué cambió).
5. **Vista de detalle ("el reverso de la hoja")**: el registro detallado de cada entrenamiento, escrito como él lo escribe (series, parciales, ritmos, sensaciones, notas). Es su nivel de detalle "obsesivo" y es lo que más valor tiene.

Prioridad: este flujo (calendario + plan/hecho + detalle) es el MVP. Reportes e IA van encima, en fases siguientes.

**Respuestas de Jorge al PDF (15/12) — validado por David:**

- Le parece todo muy bien; **no le falta nada** de lo que hace en papel.
- **Diseño: prefiere el oscuro ("Pista")**, lo ve más visual → dirección de diseño elegida: **Pista** (oscuro, números marcados, color por deporte).
- **Enfoque B2C (usuario individual), no para entrenadores** → equipos/entrenadores pasan a "quizá en el futuro". El modelo de datos no lo bloquea, pero no se construye nada de equipos.
- Registro rápido = clave, pero Jorge lo ve como una **inversión**: lo que apuntas queda registrado para siempre (argumento de producto: "tu historial deportivo, para siempre").
- Reloj: **Garmin Forerunner 265**.
- Objetivos reales (casos de prueba):
  - **10K Valencia Ibercaja, dom. 10/01/2027 → sub 48:00** (ritmo 4'48"/km).
  - **Media Maratón de Castelló, dom. 31/01/2027 → sub 1:55:00** (ritmo ≈5'27"/km). Fecha según calendarios de carreras; confirmar en la web oficial.
  - Dato: sus series 5×1000 del 2/11 salieron a una media de 4'46" (por debajo del ritmo objetivo del 10K) → buen ejemplo de "vas en línea".

**Aclaración de Jorge (15/12, tarde):** el foco es **tener control y seguimiento de los entrenamientos con un calendario**. La IA es un extra: además de proponer sesiones, debe funcionar como **chat de preguntas** ("como Claude con Garmin / Stridee"), para resolver dudas y ayudar con otros entrenamientos (p. ej. ideas de ejercicios de natación). Mientras se construye Reverso, Jorge puede usar Stridee para sus dudas.

### Principio de producto: 100% editable (decidido por David)

- Todo se puede editar siempre: sesiones planificadas, sesiones hechas, series, parciales, notas, fechas (mover de día).
- Caso típico: planifica 4×1000 y hace 3×1000 (pequeña lesión, sin fuerzas, sin ganas) → edita lo hecho. La sesión planificada queda **intacta** y la app muestra la diferencia.
- Modelo: **sesión planificada** y **sesión realizada** son registros separados y enlazados (la realizada puede existir sin plan = "extra").
  Estados derivados: `cumplida` · `modificada` (hecha, pero distinta del plan) · `no hecha` (+ motivo) · `extra`.
- Los datos importados del reloj también se pueden editar o corregir. Guardar el valor original importado por separado, para poder resincronizar o auditar.

## 2. Visión a futuro

- **Ahora: usuario individual ("usuario libre")**, cualquier deporte. Es el foco del MVP y de la UI.
- **Futuro (posible fuente de ingresos): equipos y entrenadores.** Un club o grupo con su entrenador, que ve los datos de cada atleta (con su permiso) y les asigna sesiones, con ayuda de la IA. También otros tipos de usuario que puedan aparecer.
- **Decisión de David (16/12):** el **modelo de datos se diseña desde el día 1 para soportar equipos y roles**, para no tener que rehacerlo después (si cambia algo, no pasa nada, pero la base debe aguantar). No se construye UI ni lógica de equipos hasta que toque. Ver `docs/modelo-datos.md`.

## 3. Cómo registra Jorge hoy (análisis de su sistema en papel)

Usa **dos capas**, y la app debería replicarlas:

### Capa 1: calendario mensual (planificación y vista general)

Una hoja impresa por mes. En cada día escribe:

- **Deporte(s) del día**: SWIM, BIKE, RUN, a veces dos en un día, separados por una línea (p. ej. SWIM arriba y RUN abajo).
- **Brick**: BIKE + RUN el mismo día seguidos.
- **Subtipo** de sesión: "RUN – easy", "RUN – series", "SWIM – técnica", "SWIM – volumen", "RUN – long 16 km", "bike regenerativo".
- **Otros deportes**: pádel (a menudo a las 20:00), golf (normalmente los viernes).
- **Descanso**: "REST", "FREE".
- **Plan vs. realidad**: tacha lo planificado y no hecho, o lo cambia de día con una flecha. Marca con **∅** las sesiones no hechas.
- **Eventos de vida** que condicionan el entrenamiento: viajes (Madrid varios días seguidos, rodeado con un círculo), vacaciones, Camino de Santiago (24/09–03/10), bodas, cumpleaños, comidas o conciertos.
- **Pruebas médicas o fisiológicas**: "PRUEBA ESFUERZO" (23/11).
- **Marcas amarillas = periodos de vacaciones**: marca los días con fluorescente y escribe una palabra repartida a lo largo de ellos (24/09–03/10 "CAMINO DE SANTIAGO", con una o dos letras por día; en octubre "VACACIONES" a lo largo de una semana). **"FREE"** = día libre, sin entrenar.

### Periodos y días especiales (decidido)

La app tiene que distinguir tres cosas que hoy Jorge mezcla en el papel:

1. **Periodo bloqueado / no disponible**: vacaciones, viajes (Camino de Santiago, Madrid…). Se crea como **rango de fechas** ("del X al Y: vacaciones"), con tipo y nota. En el calendario se ve como una franja (como su fluorescente).
2. **Descanso planificado / recuperación**: forma parte del plan (p. ej. martes y jueves descanso, o un día de recuperación tras una sesión dura). Puede ser **recurrente** ("todos los lunes REST").
3. **Sesión no hecha**: estaba planificada y no se hizo (∅ + motivo).

Impacto:

- Reportes y barra de objetivo: los días de 1 y 2 **no cuentan como incumplimiento**. Solo cuenta el 3.
- Agente IA: sabe que tras unas vacaciones toca una vuelta progresiva (Jorge lo apunta él mismo: "vuelta a la rutina + reset" el 5/10) y no planifica sesiones en periodos bloqueados.

### Capa 2: registro detallado (en el reverso de la hoja)

Una línea por sesión, con este formato: `fecha → deporte → detalle`. Ejemplos reales:

**Carrera**

- `2/11 → RUN → 5×1000 a ritmo objetivo de 10K | 4'49" | 4'45" | 4'45" | 4'41" | 4'51"` (series con el parcial de cada repetición)
- `3/11 → RUN → EASY 45' | 7,5 km a 6'04 min/km`
- `8/10 → RUN → series 4×1000 | 1,3 suave 5'15" | 2,4 a 4'30"`
- `10/10 → RUN → 16 km a 6'05, con un compañero` (tirada larga)
- `20/10 → RUN → cambio de ritmo: 3K a 6'20 / 2K a 6' / 2K a 5'40 / 1K a 5'`
- `26/10 → RUN → progresivo 6 km: 5'48" / 5'54" / 5'35" / 5'14" / 5'04" / 4'48"`

**Natación**

- `17/09 → 8×100 → ritmo medio 1:38/100 (los últimos 4 muy rápidos, luchando por no perder técnica) / 4×200 técnica y vuelta a la calma / Sensaciones 10/10`
- `13/10 → SWIM → 2600 m: 500 calentamiento / 2×1000 con tubo + técnica / 100 m vuelta a la calma. 2600 a 2'18`
- `7/10 → SWIM → 200 calentamiento / 5×300 con/sin/con/sin/con palas`
- `19/10 → SWIM → 8×100 con aletas / 4×200 exigentes → 1900 a 1:45`
- `29/10 → SWIM → 2000 m total / 4×400 con aletas: 1'39 / 1'40 / 1'42 / 1'42`
- `27/10 → SWIM → 1.100 con dolor de oído`
- Material que usa: **tubo** (snorkel frontal), **palas**, **aletas**, **tabla**. Ritmo siempre en min/100 m.
- Escaleras: `50-100-150-200-250-300`.

**Bici**

- `6/10 → BIKE → 65,5 km 2h20' → Segart, con viento y muy buenas sensaciones`
- `21/10 → BIKE → Canteras, con un compañero: 63 km, 900 m de desnivel, 2h38'`
- `14/10 → BIKE → 57,5 km 2h13' gravel, PR`
- `28/10 → BIKE → 30 km, me quedo sin cambio` (incidencia mecánica)
- Rutas por la zona de Valencia (Segart, Gilet…). A veces carretera y a veces gravel.

**Sesiones no hechas, con motivo**

- `21/09 → (no entrena) problema estomacal la noche anterior`
- `22/09 → RUN ∅ compromiso personal`
- `22/09 → SWIM ∅ mucho trabajo`

## 4. Lo que implica para el modelo de datos

- **Día ≠ sesión**: un día puede tener 0..N sesiones, y además eventos de vida.
- **Sesión**: deporte (swim, bike, run, brick, otro: pádel, golf, gimnasio…), subtipo (easy, series, progresivo, cambio de ritmo, tirada larga, técnica, volumen, regenerativo, competición, test), estado (**planificada / hecha / modificada / saltada + motivo**), duración, distancia, desnivel, ritmo medio o velocidad, FC (cuando venga del reloj), RPE o sensaciones (Jorge usa "x/10"), notas libres, acompañantes (opcional), ruta o lugar, PR.
- **Estructura de la sesión**: bloques (calentamiento / principal / vuelta a la calma) → series (repeticiones × distancia o tiempo, intensidad objetivo, material) → **parciales por repetición**. Es clave para la natación y las series de carrera, y es justo lo que la IA necesita para analizar la progresión.
- **Unidades por deporte**: carrera en min/km, natación en min/100 m, bici en km/h o tiempo total. Desnivel en metros.
- **Incidencias y salud**: molestias o dolor, enfermedad, mecánica. Son datos de salud: tratarlos con cuidado (privacidad y RGPD).
- **Eventos de vida y disponibilidad**: viajes, vacaciones, bodas… Le sirven a la IA para entender huecos y planificar (p. ej. "esta semana estás de viaje").
- **Competiciones y objetivos**: fecha, tipo (sprint, olímpico, 70.3…), objetivo de tiempo o ritmo (p. ej. "ritmo objetivo de 10K").
- **Pruebas fisiológicas**: prueba de esfuerzo → FC máxima, umbrales, zonas.

## 4b. Principio de producto: detalle progresivo (decidido)

"Siempre con detalle, pero no siempre es posible."

- **Único dato obligatorio**: deporte + fecha. Todo lo demás (duración, distancia, bloques, series, parciales, ritmos, FC, RPE, notas) es **opcional**.
- Vale lo mismo para planificar y para registrar lo hecho, y para cualquier deporte (también los complementarios: "3 series de saco + 3' sparring + circuito" en boxeo).
- La UI **invita** a dar más detalle (por defecto muestra la estructura completa, con atajos), pero **nunca obliga**. "Hoy he corrido 5 km chill" es un registro válido → run, 5 km, intensidad suave.
- El detalle se puede añadir después (encaja con el principio 100% editable).
- La IA, como mucho, hace **una** pregunta opcional para completar algo útil ("¿quieres añadir el ritmo?"). Nunca insiste.
- Consecuencia técnica: modelo de datos, reportes y agente IA deben **tolerar datos incompletos**. Por ejemplo, un reporte de ritmo medio solo usa las sesiones con ritmo, y la IA indica cuándo sus conclusiones se basan en pocos datos.

## 5. Entrada de datos (decisión clave de UX)

Hoy Jorge escribe **texto libre, rápido y abreviado**. Si registrar en la app es más lento que el papel, no la va a usar. Por eso:

1. **Entrada en lenguaje natural** (texto o voz) → la IA lo convierte en la estructura del punto 4 y el usuario confirma o edita. P. ej. pegar `5×1000 a ritmo 10K 4'49/4'45/4'45/4'41/4'51` y que se creen las 5 repeticiones con sus parciales.
   - **Cómo sabe el deporte**: el LLM lo deduce del texto ("5×1000 a ritmo 10K" → carrera; "8×100 con aletas", "palas" → natación; "sentadilla 4×8 a 60" → fuerza), con contexto adicional: lo planificado ese día, la actividad del reloj recién sincronizada a esa hora y los deportes del usuario. Si duda, deja el campo resaltado para que el usuario elija. Todo editable antes de guardar.
   - **Reutilizar el patrón de Blurt** (proyecto propio de David). Stack de Blurt: Angular PWA (offline con IndexedDB + sync) + NestJS con arquitectura hexagonal (ports/adapters) + MongoDB, desplegado en Render free.
     - `TranscriptionPort` → `GroqTranscriptionAdapter` (Whisper Large v3 Turbo en Groq).
     - `EventExtractionPort` → `GroqEventExtractionAdapter` (modelo `openai/gpt-oss-120b` en Groq, con **tool calling** y un JSON schema muy descrito, más fecha y zona horaria de referencia para resolver "mañana", "el martes"…).
     - Flujo: nota → transcripción → extracción → **confirmación del usuario** → guardar. Con deshacer y editar.
     - Para esta app: misma arquitectura, cambiando el schema del tool (`extract_workout_sessions`: deporte, tipo, bloques, series, parciales, ritmos, material, sensaciones, estado plan/hecho). El código no se copia tal cual (Blurt usa Mongo), pero los ports y el prompt sí sirven de base.
     - Nota: el README de Blurt dice "Llama 3.3", pero el código usa `openai/gpt-oss-120b` (la constante se sigue llamando `LLAMA_MODEL`).
   - **Privacidad (datos de salud, RGPD)**: según su documentación, Groq no entrena con los datos de la API, ofrece zero data retention configurable en _Data Controls_ y guarda los datos retenidos en EE. UU. → activar ZDR y revisar el DPA y la transferencia internacional antes de producción.
2. **Formulario rápido** por deporte como alternativa.
3. **Importar archivos .FIT / GPX / TCX** exportados desde el reloj. Es universal: vale para cualquier marca.
4. **Integraciones con relojes**: ver sección 5b.
5. ❌ **Strava descartado**: su acuerdo de API prohíbe usar los datos en IA y en analítica.

## 5b. Integraciones con relojes

Dispositivos de prueba disponibles: **Garmin** (Jorge y otro amigo), **Huawei** (David), **Apple Watch** (pareja de David).

| Marca       | Cómo se accede                                                                         | ¿Vale para una app web? | Notas                                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Garmin      | Garmin Connect Developer Program, API en la nube (OAuth 2.0, push/pull, archivos .FIT) | ✅ Sí                   | API **Personal** = datos propios, acceso inmediato (para pruebas). Para más usuarios, nivel **Starter**: empresa + aprobación de Garmin, con retrasos conocidos.                                                                           |
| Huawei      | Huawei Health Kit, **REST API en la nube** (OAuth con HUAWEI ID)                       | ✅ Sí                   | Hace falta cuenta de desarrollador y solicitar Health Kit. El usuario tiene que activar "HUAWEI Health Kit" en la app Huawei Health. Verificar qué datos de entrenamiento expone (series, FC…).                                            |
| Apple Watch | HealthKit, **solo en el dispositivo**: no hay API en la nube                           | ❌ No directamente      | Hace falta una **app nativa iOS** (o Capacitor/Expo) que lea HealthKit y lo mande a nuestro backend. Apple Developer Program 99 $/año. Truco para el prototipo: un **Atajo de iOS** que lea los entrenos y haga POST a un webhook nuestro. |

**Arquitectura**: capa de _adaptadores de fuentes_ (manual, NL, .FIT, Garmin, Huawei, Apple…) → **esquema normalizado propio** (sección 4) → guardar también el payload original. Añadir un reloj nuevo = escribir un adaptador nuevo.

**Agregadores** (una sola API para muchos relojes), para valorar más adelante:

- De pago: Terra, Junction (ex-Vital), ROOK, Spike, Thryve (Thryve aloja en la UE). Cuestan cientos de €/$ al mes: no tienen sentido para el MVP.
- **Open Wearables**: open source (MIT), self-hosted y gratis (pagas tu propio hosting), con **servidor MCP** para consultar los datos con IA. Soporta Garmin, Polar, Suunto, Oura, Whoop… y Apple Health/Health Connect mediante SDK móvil. **No lista Huawei.** Candidato serio si crecemos en número de marcas.
- Aunque usemos un agregador, Apple Health sigue necesitando una app móvil: ningún agregador lo evita.

## 5c. Deportes principales y deportes complementarios (decidido)

- **Principales** = los deportes con los que el usuario prepara su objetivo o competición (en triatlón: natación, bici, carrera). Tienen el registro rico (series, parciales, ritmos, FC) y son el foco de reportes, barra de objetivo e IA.
- **Catálogo de deportes abierto** (decidido): pádel, golf, boxeo, gimnasio/fuerza, yoga, escalada, fútbol… son ejemplos, no una lista cerrada. Tabla `sports` con deportes predefinidos y **deportes personalizados** que crea el usuario (nombre, icono/color, tipo de registro).
- **Color por familia de deporte** (carrera, agua, ciclismo, fuerza, combate, raqueta, equipo, cuerpo y mente, montaña/otros), no uno por deporte. Cada deporte se distingue por icono y nombre; el usuario puede cambiar el color de los suyos. Ver `docs/diseno.md`.
- **Catálogo amplio desde el principio** (~50–70 deportes), como **datos (seed en BD), no código**: añadir un deporte = añadir una fila. Cada deporte del catálogo tiene: nombre (es/en), icono, color, **plantilla de registro** (resistencia / fuerza / bloques / básico), campos propios opcionales (p. ej. baloncesto: minutos jugados, tipo partido/entreno) y factor de carga orientativo.
  - Prioridad para la primera versión (los más comunes): correr, natación, bici (carretera, gravel, MTB, rodillo), triatlón/brick, gimnasio/fuerza, crossfit, boxeo y deportes de combate, pádel, tenis, fútbol, baloncesto, golf, yoga/pilates, senderismo/trail, remo, escalada, HIIT/clases.
  - Idea a verificar: alinear el catálogo con los tipos de deporte del formato **FIT** (sport/sub_sport), para que lo importado de Garmin caiga directamente en el deporte correcto.
- **Principal vs. complementario lo decide cada usuario**, no la app: para Jorge lo principal es natación, bici y carrera; para David pueden ser boxeo y gimnasio. Lo principal se define por el objetivo activo.
- **Tipos de registro** según el deporte:
  1. _Resistencia_ (correr, bici, nadar, remo…): distancia, tiempo, ritmo, series, parciales, FC.
  2. **_Fuerza / gimnasio_** (nuevo): ejercicios → series × repeticiones × peso (o tiempo), descanso, RPE por serie. Permite seguir la progresión de cargas (p. ej. sentadilla 4×8 a 60 kg → 62,5 kg) y que el coach proponga subir peso o hacer una descarga.
  3. _Sesión libre / por bloques_ (boxeo, clases, circuitos): bloques con nombre y duración ("3 × 3' saco", "sparring 3'", "circuito"), intensidad.
  4. _Básico_ (golf, pádel, cualquier otro): duración + intensidad + notas + 1–2 campos propios opcionales (hoyos, partidos…).
- Ejemplos de registro de los complementarios: pádel, golf, boxeo, gimnasio… (los de Jorge y David). Se registran con un formulario **ligero**: duración, intensidad percibida y notas, más algún campo propio de cada deporte (golf: hoyos; boxeo: rounds o ejercicios; pádel: partido o entreno).
- Cuentan como **carga pequeña**: la IA los tiene en cuenta para no ponerte series duras el día siguiente a 1h30' de pádel, pero no son el centro de la app.
- **Sin pulsómetro** (boxeo con guantes, gente sin banda de pecho): la carga se estima con **RPE de sesión** = intensidad percibida (1–10) × minutos. Es un método estándar en entrenamiento deportivo y no necesita FC. Si hay datos de FC (banda o reloj), se usan además. La banda de pecho es opcional, nunca obligatoria.
- Calorías: como mucho una estimación orientativa y marcada como tal. No es una métrica central.
- Cada sesión, de cualquier deporte, tiene su **valoración o calidad** (las "sensaciones x/10" de Jorge) y notas.

## 5d. Uso sin cobertura (offline-first) — decidido 16/12

Se registra justo al acabar de entrenar, a menudo sin señal (vestuario de piscina, montaña). Por eso:

- La PWA guarda en el móvil (IndexedDB) los registros y las notas de voz, y los **sincroniza al volver la conexión**. Es el mismo patrón que Blurt.
- El calendario y las fichas recientes se ven sin conexión (caché).
- IDs generados en el cliente (uuid) para que reintentar la sincronización no duplique nada.
- Conflictos: gana la última edición por registro (`updated_at`). Un aviso discreto indica lo que está pendiente de subir.
- La transcripción y la extracción con IA se hacen al recuperar la conexión. Mientras, la nota queda como "pendiente de procesar".

## 5e. Cuentas, acceso y privacidad — decidido 16/12

- **Registro e inicio de sesión con Google** (un toque) **y con email y contraseña**, los dos a la vez. El nuevo Amplify admite Google como proveedor social en el bloque `auth` de `amplify.jsonc` (redirect URI: `<backend URL>/auth/callback/google`).
- Al registrarse: **aceptar la política de privacidad y el tratamiento de datos de entrenamiento y salud** (casilla obligatoria). Se guarda la versión aceptada y la fecha.
- Desde el primer usuario: **descargar mis datos** (CSV/JSON) y **borrar mi cuenta y mis datos** (borrado real en cascada y revocación de las integraciones).
- Pantalla de **Perfil**: mis deportes (principales y otros), relojes y apps conectadas, preferencias (unidades, idioma, zona horaria), uso del coach dentro del plan gratuito, privacidad y cerrar sesión.

## 5f. Historial

- **Historial de Jorge (sept–nov)**: cuando la app esté hecha y Jorge tenga cuenta, se carga a mano a partir de las fotos de sus hojas (David se lo pedirá a Claude Code, como un seed para su usuario). No hace falta una función específica.
- **Importar historial de otras apps** (importante, pero después del MVP): leer el archivo que cada usuario descarga de su cuenta de Strava o de Garmin (zip con .fit/.gpx/.csv), evitando duplicados por fecha y duración. Así un usuario nuevo llega con años de datos. Revisar antes las condiciones de Strava para este caso (es el archivo del propio usuario, sin pasar por su API).

## 6. Reportes

Objetivo: que motiven y que se entiendan de un vistazo. Solo gráficas con sentido (feedback de David, 16/12: "muchas más gráficas, pero que tengan sentido", incluidas gráficas de líneas).

- Periodos: semana, mes, 6 meses, año. Por deporte y en total.
- Tiles: sesiones, % de plan cumplido, días de viaje/vacaciones.
- **Líneas**:
  - Evolución del ritmo en un tipo de sesión clave (p. ej. series de 1000), con la línea del ritmo objetivo. "Más arriba = más rápido".
  - **Este mes frente al anterior**: horas (o km) acumuladas día a día, dos líneas, con los periodos fuera sombreados.
  - Natación: ritmo medio por 100 m. Fuerza: progresión del peso por ejercicio.
- Por deporte: sesiones o tiempo por deporte (barras horizontales).
- **Esfuerzo por semana** (antes "carga"): minutos × intensidad (1–10). Se explica en la propia tarjeta; cuenta aunque no haya reloj.
- **Mejores marcas recientes** (mejor 1000, tirada más larga, salida en bici más larga…), con la fecha y la comparación con la anterior.
- Motivos de las sesiones no hechas.

## 6b. Objetivos y competiciones, con barra de progreso (idea de David)

- El usuario crea un **objetivo**: competición (p. ej. "10K Valencia" dentro de 3 meses) con fecha, distancia/modalidad y **marca objetivo** (tiempo o ritmo: 10K en 47:30 → 4'45"/km).
- La app muestra una **barra de progreso hacia el 100%** que motive y "empuje" a llegar al objetivo.
- **Flujo (visión de David)**:
  1. El **usuario fija el objetivo** (p. ej. media maratón dentro de 3 meses en 1h30 → 4'16"/km). La IA **puede recomendar** un objetivo realista según su historial, pero **el usuario decide**.
  2. La IA genera un **plan hacia atrás** desde la fecha: sesiones por semana con intensidad, ritmos y carga, más **mini-objetivos o hitos** intermedios (p. ej. semana 4: 10K a 4'25"; semana 8: tirada de 16 km a ritmo controlado) y referencias de carrera (pasar el km 5 en X').
  3. La **barra = el camino recorrido hacia el objetivo**: cuánto del plan entre la fecha de inicio y la de la competición se ha completado, y **con qué calidad**.
- **Cálculo propuesto (v1, sencillo y explicable)**:
  - Cada sesión planificada del plan del objetivo vale lo mismo (o más si es una sesión clave).
  - Hecha y "bien" (ritmo o intensidad objetivo alcanzados, o RPE coherente) = 100% de su valor · modificada = parcial (p. ej. 50%) · no hecha = 0 · los días de vacaciones o descanso **no restan**.
  - **Hitos** cumplidos → bonus o confirmación ("vas en línea"); hitos fallados → la IA propone ajustar el plan o el objetivo.
  - Ejemplo: media maratón, 12 semanas × 3 sesiones = 36. A la semana 8: 22 bien + 2 modificadas → (22 + 2×0,5) / 36 ≈ **64%**.
- Dos indicadores distintos, para no confundir:
  - **Barra de progreso** (camino recorrido con calidad): lo que ve el usuario y le motiva.
  - **Estado "en línea / por debajo / por encima"** del objetivo, según hitos y ritmos recientes. No se muestra como "% de probabilidad", porque sería un número inventado.
- El usuario debe poder **ver de dónde sale el %** (no un número mágico).
- Salvaguarda: la barra **no debe premiar entrenar de más** (más volumen ≠ más %). Solo cuentan las sesiones del plan y el rendimiento, con los límites de carga del agente IA.
- Un objetivo alimenta al agente de IA: el plan de entrenamiento se construye hacia atrás desde la fecha de la competición.
- Varios objetivos a la vez (p. ej. un 10K en marzo y un triatlón olímpico en junio), con uno marcado como principal.

## 7. Agente de IA entrenador (requisitos y límites)

- Recomienda las **próximas sesiones** según el historial reciente, el foco de las últimas semanas, la próxima competición y su fecha, la FC y los ritmos, el material disponible, la disponibilidad (eventos) y los puntos débiles (natación).
- Ejemplo de razonamiento esperado: "las series de 1000 ya salen a ritmo objetivo con FC controlada → siguiente bloque: trabajo de velocidad/explosividad".
- **No inventa datos**: consulta mediante herramientas (`get_sessions`, `get_weekly_summary`, `get_next_competition`, `get_session_detail`…).
- **Salida estructurada** (JSON con schema) para el plan propuesto, que el usuario acepta → se convierte en sesiones _planificadas_.
- **Límites aplicados en código**, no solo en el prompt: incremento máximo de carga semanal y descansos mínimos.
- **Molestias y sobrecargas ("con dos dedos de frente", decidido por David)**:
  - Sobrecarga leve o agujetas (hombro o cuádriceps cargado…) → consejos de sentido común: estiramientos suaves, movilidad, rodillo, descanso activo, bajar la intensidad o el volumen unos días, y ajustar el plan automáticamente.
  - **Señales de alarma** → no aconseja ejercicios y recomienda médico o fisio: dolor agudo o punzante, hinchazón, cojear, dolor que no mejora en unos días o que empeora al entrenar, dolor en el pecho, mareos, falta de aire anormal.
  - Nunca diagnostica ni recomienda medicación.
- Ámbito cerrado: entrenamiento de resistencia y los datos del usuario.
- Versión equipos: la IA sugiere y **el entrenador valida** antes de asignar.

## 8. Stack (decidido: nuevo AWS Amplify)

- **Plataforma: nuevo AWS Amplify** (relanzado en el re:Invent, dic. 2026). Todo en uno: hosting + CI/CD (GitHub/GitLab, previews por PR) + Postgres serverless con RLS + Better Auth + Data API tipo PostgREST. Plan Basic gratuito. Hackathon "Amplify Your Ideas" hasta el 15/01/2027.
- **Framework: Next.js (App Router) + TypeScript**, full-stack. El nuevo Amplify solo ejecuta código de servidor a través de frameworks con adaptador (Next.js, Nuxt, Astro, SvelteKit, React Router); **no ejecuta un servidor NestJS**. Next.js es el más soportado.
- **Backend dentro de Next.js** (route handlers / server actions), con la **arquitectura hexagonal de Blurt** sin NestJS:

  ```
  src/
    domain/          # entidades + puertos (sin dependencias de framework)
    application/     # casos de uso
    infrastructure/  # adaptadores: Postgres (Drizzle), Groq, Garmin, Huawei, FIT parser…
    app/             # Next.js: UI + route handlers finos que llaman a casos de uso
  ```

  El dominio no conoce Amplify ni Next.js → si algún día se migra (a NestJS, Supabase…), solo cambian los adaptadores.

- **BD**: PostgreSQL de Amplify, accedido con **Drizzle** (soportado; David da el visto bueno el 16/12, conoce Prisma) y migraciones SQL en el repo. Reportes = vistas / materialized views. RLS para aislar los datos de cada usuario y equipo.
- **Región: Europa (Irlanda o Estocolmo)** → datos de salud en la UE (RGPD).
- **Verificado en la documentación y en artículos (15/12/2026)**:
  - **Plan Basic (0 $, sin límite de tiempo)**: hasta 25 apps, **2 entornos por app** (preview + production), 2 backends. Al mes: **5 vCPU-horas de cómputo de hosting, _builds incluidos_**, 400 GB-h de memoria, **100 BCU-horas por backend**, **1 GB de BD por backend**, 100 GB de transferencia y 1M de peticiones. La BD escala hasta 1 BCU. Al llegar a un límite, los recursos **se pausan** (nunca cobra).
  - Los BCU-horas no se cuentan mientras el backend está inactivo: se duerme tras 5 min sin tráfico y despierta con la siguiente petición.
  - ⚠️ **Un backend sin uso durante 7 días se pausa** hasta ejecutar `aws amplifygen3 backend resume` a mano. Para una app de un grupo pequeño (p. ej. todos de vacaciones) es un riesgo real.
  - ❌ **Sin cron ni funciones independientes**, sin realtime/WebSockets, sin SDKs móviles y sin CDK. Todo el código de servidor va dentro de la app web (route handlers). También se puede servir una API **Hono** bajo `/api/`\* con el adaptador de Node.
  - Storage: se **conecta un bucket S3 existente** como integración.
  - IA: hay integración con **Amazon Bedrock** (Amplify inyecta el modelo y la región; se llama desde una ruta del servidor y admite streaming). Se factura aparte.
  - Regiones en la UE: **eu-west-1 (Irlanda), eu-west-2 (Londres), eu-north-1 (Estocolmo)**. Frankfurt aún no.
  - Timeouts de route handlers/SSR: **no documentados** → probar pronto con una llamada larga al LLM.
- **Mitigaciones decididas**:
  - **Tareas programadas y keep-alive**: workflow programado de **GitHub Actions** (cron) que llama a rutas protegidas (`/api/cron/`\* con secreto): resúmenes semanales, sync con Garmin y un **keep-alive diario** (`/api/cron/keepalive`, hace un `SELECT 1` en la BD) para evitar la pausa de 7 días. Diario y no semanal por margen: el cron de GitHub Actions puede retrasarse o saltarse alguna ejecución. Coste prácticamente nulo, porque el backend vuelve a dormirse a los 5 min. Verificar que cuenta como uso. Alternativa: EventBridge Scheduler fuera de Amplify.
  - **Builds**: los 5 vCPU-h incluyen builds → si se agotan, hacer el build en GitHub Actions y subir el artefacto (Amplify permite desplegar subiendo un build). Medir el consumo las primeras semanas.
  - Archivos .FIT y audio: procesar en memoria y no guardarlos en el MVP. S3 solo si hace falta.
  - Servicio muy nuevo, sin ruta de migración documentada → dominio desacoplado (hexagonal) y Postgres estándar (`db dump`).
  - LLM detrás de un puerto (`LlmPort`): Groq (rápido, gratis para empezar, datos en EE. UU.) o **Bedrock en región UE** (los datos de salud no salen de la UE, pero es de pago). Se cambia por configuración.

## 8b. Modelo de negocio y control de costes de IA (decidido)

- **Fase 1 (pocos usuarios, el grupo de amigos)**: todo gratis.
- La IA cuesta dinero → **cuota gratuita de IA por usuario** (X tokens o peticiones por día/semana/mes, configurable).
- Señal de negocio: cuando el uso se acerque a los límites, se decide el modelo (freemium, pago directo, plan de equipos). Equipos y precios los definirán Jorge y David más adelante.
- **Preparar la arquitectura desde el día 1, sin construir pagos todavía**:
  - Tabla `plans` (de momento solo `free`) y `user.plan_id`: cuotas y features por plan, en datos, no en código.
  - **Ledger de uso de IA** (`ai_usage`): usuario, feature (parseo de texto/voz, coach, reporte), modelo, tokens de entrada y salida, coste estimado, fecha.
  - **Comprobación de cuota antes de cada llamada** al LLM + rate limiting. Al llegar al límite, mensaje claro y la app **sigue funcionando sin IA** (registro, calendario y reportes son siempre gratis porque no gastan tokens).
  - **Tope de gasto global** mensual (kill switch) para que nunca llegue una factura sorpresa.
  - Panel interno con métricas: usuarios activos, uso de IA por feature y coste mensual → es lo que dirá cuándo y cómo cobrar.
  - Entitlements por _equipo_ además de por usuario, para cuando lleguen los equipos.
- Ahorro de tokens: modelo barato y rápido para parsear entradas; modelo mejor solo para el coach. Pasar al LLM resúmenes agregados en SQL, no el historial crudo. Cachear las recomendaciones semanales.

## 8c. Competencia y referencias

- **Stridee** (conector MCP para Claude, publicado dic. 2026): el usuario conecta su reloj (Garmin, Oura, WHOOP, Apple Health, Polar, COROS…) y en el chat de Claude pregunta por HRV, pulso en reposo, sueño, deriva cardíaca o VO₂max, y puede crear entrenos y mandarlos al reloj. Solapa con nuestro **coach**. Es de uso personal dentro de Claude, no una API para nuestra app.
  - Uso para nosotros: **validar el coach** con el Garmin de Jorge antes de programarlo, e inspirarnos en sus métricas (HRV frente a la media de 60 días, deriva cardíaca, VO₂max frente a volumen).
  - **Lo que nos diferencia**: calendario plan vs. realidad, el porqué de cada sesión no hecha, registro por voz con abreviaturas, deportes sin reloj (pádel, boxeo), vacaciones y descansos, objetivos con barra, equipos con entrenador, y todo en una app propia en español sin depender de un chat.
- **athletedata.health** (competidor directo, el más cercano): app de coaching con IA para deportistas de resistencia (runners, ciclistas, triatletas). Plan de 14 días que se reajusta cuando "la vida se mete por medio", envía sesiones al reloj y escribe de forma proactiva por iMessage/Telegram/WhatsApp. Dicen tener 41 fuentes (Garmin, Apple Health, Strava, TrainingPeaks, Hevy…; **no Huawei**). Precio: **39 $/mes** coaching (7 días de prueba) o 9 $/mes solo MCP. Carga de entrenamiento (CTL), readiness/HRV, coach basado en metodologías conocidas (80/20 de Seiler, VDOT de Daniels). Dicen tener 100.000+ usuarios (no verificado). Sin API para terceros.
  - Ideas a copiar: **mensajes proactivos** (WhatsApp/Telegram: "mañana toca X", "¿cómo fue el entreno?" → también como vía de registro), **plan que se reescribe solo**, coach apoyado en **metodologías reconocidas**, métrica de carga tipo CTL/ATL.
  - Posicionamiento frente a ellos: más barato o gratis (justo lo que Jorge no quiere pagar), registro tipo cuaderno con plan vs. realidad y el porqué, voz con abreviaturas, cualquier deporte sin reloj (boxeo, pádel), español, equipos con entrenador.
- Otros plugins del directorio de Claude con el mismo estilo: HYBRD (Apple Watch, Garmin, Whoop, COROS), Running Race Coach y Cycling Training (Strava).

## 9. Preguntas abiertas

- [x] Lo que Jorge contará más adelante (funcionalidades más allá del núcleo).
- [x] Plan vs. hecho: también "hecha distinta" → todo editable (ver principio 100% editable). Falta decidir cómo se muestra la diferencia en la UI.
- [x] Plataforma: **mobile-first**. PWA instalable, diseñada primero para móvil (se registra justo al acabar de entrenar), y responsive para que se vea perfecta en web/escritorio.
- [x] Nivel de detalle: siempre se invita a dar detalle, pero es opcional (ver 4b, detalle progresivo). Se puede cambiar de deporte en cualquier momento (principio 100% editable).
- [x] Reloj de Jorge: Garmin Forerunner 265.
- [x] LLM de Blurt: Groq (Whisper + gpt-oss-120b). Sin entrenamiento con datos de la API y con ZDR disponible.
- [x] Apple Watch (recomendación): **no entra en el MVP** (el usuario principal, Jorge, usa Garmin). Fase de pruebas internas: **Atajo de iOS** → webhook propio (gratis, valida el adaptador). Solo cuando haya usuarios reales con Apple: **app con Capacitor** que envuelva la web y lea HealthKit (Apple Developer Program, 99 $/año). De paso se gana presencia en las stores y, en Android, acceso a Health Connect.

### Orden de integraciones propuesto

> Objetivo: que el usuario **no tenga que hacer nada** después de entrenar. El reloj ya sube la actividad a Garmin Connect al sincronizar con el móvil. Nosotros la traemos de ahí:
>
> - **API Personal** (nuestras cuentas, acceso inmediato): **polling** desde un cron (GitHub Actions, p. ej. cada 30–60 min) → el entreno aparece solo, con algo de retraso. Por verificar: límites de uso de la API Personal.
> - **Starter** (usuarios externos, requiere aprobación): Garmin hace **push / ping** a nuestro endpoint en cuanto el usuario sincroniza → casi instantáneo. El acceso al programa es gratuito para empresas aprobadas.
> - Subir el .FIT a mano es solo el plan B.

1. MVP: **Garmin con sincronización automática** (API Personal + cron) + entrada por lenguaje natural (texto/voz) + subir .FIT/GPX a mano como respaldo.
2. Formulario manual rápido y deportes complementarios.
3. Huawei Health Kit (REST) y Apple vía Atajo de iOS, solo para pruebas internas.
4. App Capacitor (HealthKit + Health Connect) y Garmin Starter cuando haya usuarios externos. (Equipos/entrenadores: fuera del plan por ahora; Jorge ve la app enfocada al usuario individual.)

- [x] Stack: nuevo AWS Amplify + Next.js/TypeScript con arquitectura hexagonal (ver sección 8).
- [x] Documentación de Amplify verificada (ver sección 8). Quedan por probar: el timeout real de los route handlers y si el ping de GitHub Actions evita la pausa de 7 días.
- [x] Competiciones/objetivos: sí, con barra de progreso (ver 6b). Casos reales: 10K Valencia 10/01/2027 sub 48 y Media de Castelló 31/01/2027 sub 1:55.
- [x] Barra de progreso: camino recorrido del plan, ponderado por calidad, con hitos (ver 6b, v1). Pendiente: afinar los pesos con uso real.
- [x] Marcas amarillas = vacaciones (Camino de Santiago, etc.); "FREE" = día libre. → Periodos bloqueados + descansos planificados (ver sección 3).
- [x] Pádel, golf, boxeo… = deportes complementarios, carga pequeña, registro ligero con RPE (ver 5c).
- [x] Modelo de negocio: gratis al principio, con cuota de IA y la arquitectura preparada para cobrar (ver 8b). Precios y equipos: más adelante.
- [x] Nombre en clave: "Reverso". Nombre comercial: más adelante.

- [x] Enfoque: usuario individual (B2C). Equipos/entrenadores aparcado.
- [x] Dirección de diseño: **Pista** (oscuro). Siguiente paso: Design System.
