# Diseño: dirección "Pista"

> **Única fuente de verdad del diseño.** Dirección elegida por Jorge y David el 16/12/2026; rediseñada con Stitch el 17/12/2026.
> Lo exportado de Stitch está en `docs/design/stitch/` como **referencia visual**: no es código final ni manda sobre este documento. Sus datos son de ejemplo y no se copian.
> Los valores viven en `src/ui/tokens.css` (configuración de Tailwind). Si cambias un token o un componente, actualiza también este documento. Muestra de componentes: `/ui`, solo en desarrollo.

## Principios

- **Móvil primero.** Se diseña para 390 px de ancho. PWA instalable.
- **Oscuro.** Alto contraste para leer en la calle justo después de entrenar. Nunca negro puro.
- **Los números mandan.** Ritmos, tiempos, pesos y porcentajes en JetBrains Mono, 700 y con cifras tabulares.
- **Un color por familia de deporte**, el mismo en calendario, gráficas y fichas.
- **Registrar rápido.** La barra "Cuéntame tu entreno…" está siempre a mano en el calendario.
- **Superficies planas.** La jerarquía sale del tono (`bg` → `surface` → `surface-2`) y de bordes de 1 px. Sin gradientes decorativos, sombras, desenfoques ni emojis. La única trama es la rayada de los periodos fuera, que es información.
- Textos en español, cercanos y breves, con verbos claros: "Guardar entreno", "Añadir al jueves".

## Tailwind

Se usa **Tailwind CSS 4**, con la configuración de Stitch como base, escrita en CSS (`@theme` en `src/ui/tokens.css`) en lugar de `tailwind.config.js`.

- Las escalas por defecto de color, radio, texto, fuente, sombra y desenfoque están vacías: `bg-red-500` o `shadow-lg` no generan nada.
- Tailwind solo lee `src/`. Las clases se escriben enteras (`bg-sport-run-bg`), nunca por trozos (`bg-${x}`).
- **Nada de `style={…}`**: la CSP lo bloquea en producción. Para un ancho que sale de un dato, SVG con atributos (ver `ProgressBar`).
- Iconos en SVG propio (`src/ui/Icon.tsx`) y fuentes servidas por `next/font`: la CSP no deja cargar nada de otras webs.
- Las páginas usan componentes de `src/ui/`. Si un patrón se repite, se convierte en componente.

## Tokens

### Color

| Token | Valor | Uso |
|---|---|---|
| `bg` | `#0D0F12` | Fondo de la app |
| `surface` / `surface-2` | `#171A1F` / `#23272E` | Tarjetas / filas, pistas y opción activa |
| `nav` | `#111418` | Navegación |
| `border` / `border-strong` | `#252B34` / `#363D48` | Bordes de tarjeta / bordes destacados |
| `border-control` | `#7A8290` | Borde de los campos de formulario (contraste ≥ 3:1) |
| `text` / `text-muted` | `#F2F4F7` / `#B0B8C5` | Texto / texto secundario |
| `accent` / `on-accent` | `#C8F53A` / `#0D0F12` | Acción principal, "hecho" |
| `accent-soft` / `on-accent-soft` | `#2C3610` / `#D9FA6B` | "En línea" |
| `warn` / `on-warn` | `#F2C94C` / `#0D0F12` | Solo viajes, vacaciones y avisos |
| `warn-soft` / `on-warn-soft` | `#33290D` / `#F7D977` | "Un poco por debajo" |
| `changed` / `on-changed` | `#FF5C7A` / `#0D0F12` | Punto de sesión cambiada, grabando |
| `danger` / `on-danger` | `#FF6B5E` / `#0D0F12` | Errores y borrar |

No hay 70 colores distinguibles, así que el color va por **familia** y cada deporte se distingue por su **nombre e icono**:

| Familia (`sports.family`) | Ejemplos | Token | Texto / fondo del chip |
|---|---|---|---|
| `running` | correr, trail, atletismo | `sport-run` | `#C8F53A` / `#2C3610` |
| `water` | natación, remo, surf | `sport-water` | `#3DD6F5` / `#0F3440` |
| `cycling` | carretera, gravel, MTB | `sport-bike` | `#FF8A3D` / `#3D2310` |
| `strength` | gimnasio, crossfit | `sport-strength` | `#B9A3FF` / `#2A2245` |
| `combat` | boxeo, artes marciales | `sport-combat` | `#FF6B5E` / `#3F1A17` |
| `racket` | pádel, tenis | `sport-racket` | `#F59BEA` / `#3A1736` |
| `team` | fútbol, baloncesto | `sport-team` | `#5FA8FF` / `#14284A` |
| `mind_body` | yoga, pilates | `sport-mind` | `#7EE0B5` / `#123A2C` |
| `mountain`, `other` | senderismo, escalada, golf | `sport-mountain` | `#C9CED6` / `#2A2F37` |

- Triatlón o brick: se muestran las dos sesiones con sus colores.
- El usuario puede cambiar el color de sus deportes (`user_sports.color_override`) dentro de una paleta cerrada que cumple el contraste.

### Tipografía

Space Grotesk (`font-ui`) para la interfaz. La utilidad `num` pone JetBrains Mono con cifras tabulares. Los tamaños se guardan en `rem`, para respetar el tamaño de letra de cada persona; aquí, en px a tamaño normal.

| Token | Tamaño / línea | Peso | Uso |
|---|---|---|---|
| `display-lg` | 30 / 34 | 700 | Título de pantalla, en mayúsculas |
| `headline-md` | 20 / 26 | 700 | Título de tarjeta grande y de hoja inferior |
| `title-sm` | 16 / 22 | 700 | Título de tarjeta, botones |
| `input` | 16 / 22 | 400 | Campos (menos de 16 px hace zoom en iOS) |
| `body-md` / `body-sm` | 14 / 20 · 13 / 18 | 400 | Cuerpo / texto secundario |
| `label-eyebrow` | 11 / 14 | 600 | Línea en lima sobre el título, en mayúsculas |
| `label-sm` | 11 / 14 | 500 | Etiquetas y chips. **Mínimo: nada por debajo de 11 px** |
| `mono-xl` / `lg` / `md` / `sm` | 28 · 22 · 15 · 12 | 700 | Cifras |

### Forma, espacio y movimiento

- Radios: `chip` 4, `cell` 8, `seg` 10, `card` 14, `pill`.
- Espacio: `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 20, `2xl` 24, `3xl` 32; `touch` 44.
- Anchos: `max-w-form` 448 (formularios y hojas), `max-w-app` 1.000, `sidebar` 220.
- Transiciones de 100 ms, solo en color, opacidad y escala al pulsar. Con "reducir movimiento" se quitan.

## Layout

- **Móvil**: navegación inferior fija con Calendario, Objetivos, Reportes y Coach. Al Perfil se llega desde el avatar de la cabecera.
- **Desde 1.024 px**: la navegación pasa a un lateral de 220 px, con el Perfil incluido, y el contenido va centrado hasta 1.000 px. El calendario y los reportes usan ese ancho (detalle del día junto al mes, gráficas en dos columnas); los formularios se quedan en 448 px.
- El marco está en `src/app/(app)/layout.tsx`; cada pantalla usa `Page`.

## Componentes

### Construidos (`src/ui/`)

| Componente | Notas |
|---|---|
| `Page`, `ScreenHeader` | Ancho, línea superior, título y acción a la derecha. |
| `Nav` | Inferior o lateral, según el ancho. |
| `Button`, `ButtonLink`, `TextLink` | Primario (lima), secundario y peligro. `TextLink inline` solo dentro de una frase. |
| `Field`, `PasswordField`, `SelectField`, `Checkbox` | Etiqueta siempre visible; la contraseña se puede mostrar. |
| `ListRow`, `ListRowButton`, `ListRowLink` | Fila de ajuste: nombre a la izquierda, valor a la derecha. Con flecha si abre algo. |
| `Card`, `Tile` | Tarjeta de 14 px / cifra con etiqueta. |
| `Chip` | **Hecha**: fondo de la familia. **Planificada**: borde discontinuo. **En parte**: fondo + medio círculo. **Cambiada**: fondo + punto `changed`. **No hecha**: gris y tachada. El estado se lee también con lector de pantalla. |
| `Badge` | Cumplida (lima), En línea y En parte (lima suave), Un poco por debajo (amarillo suave). |
| `SegmentedControl` | Mes/Semana, periodos. Botones de 44 px. |
| `ProgressBar` | 12 px; el porcentaje se escribe debajo, en mono. |
| `LineChart` | SVG (la CSP no deja `style`). 2,5 px en lima con punto final; comparación en gris discontinuo; objetivo en blanco discontinuo; días fuera como banda amarilla al 10 %. Tocar la gráfica elige el punto y su valor sale encima; hay una lista oculta para el lector de pantalla. |
| `BottomSheet` | `<dialog>` nativo anclado abajo (centrado en escritorio), para editar un dato o añadir un motivo. Sin asa de arrastre: se cierra con el botón, con Escape o tocando fuera. |
| `EmptyState`, `ErrorState`, `Skeleton` | Los tres estados que toda vista debe tener. |
| `Disclosure` | Detalle opcional, cerrado al principio. |
| `UndoBar` | "Sesión borrada. Deshacer". Sin temporizador: se queda hasta cerrarla o hacer otra cosa. |
| `SyncPill` | "Sin conexión · 3 cambios por sincronizar". No aparece si todo está subido. |
| `travel-hatch` (utilidad) | Trama de viaje o vacaciones, con etiqueta en `warn`. |

### Calendario (`src/app/(app)/calendario/`)

| Componente | Notas |
|---|---|
| `DayCell` | ≥ 72 px de alto, radio `cell`. Toda la celda es el botón que abre el día. Hoy: borde lima de 2 px. Día elegido: fondo `surface-2`. Periodo fuera: `travel-hatch`. Dos chips como máximo y "+1". |
| `DayDetail` | Sesiones, periodos y descansos del día, en filas de ≥ 44 px, bajo el mes (al lado en escritorio). |
| `CalendarSheet` | Todo se crea y se edita en la misma hoja inferior. Mover una sesión es elegir el día, sin arrastrar. |

Descanso y recuperación: texto gris, sin color. "Libre" no se usa: un día vacío ya se ve vacío.

| `CaptureBar` | Píldora fija sobre la navegación, con micrófono de 44 px en lima. Solo aparece con la IA activada. |
| `SplitsChart` | Más alto = más rápido; objetivo en línea discontinua; lima si cumple, `accent-soft` con borde si no. |

Lo que comparten calendario, reportes, objetivos e importación (deportes, formatos, `SportSelect`) vive en `src/app/(app)/_training/`.

### Otras pantallas

| Pantalla | Notas |
|---|---|
| Reportes | Semana, mes, 6 meses y año, con anterior y siguiente (nunca el futuro). Cifras arriba y "de dónde sale" el % del plan. Tres bloques: Progreso (ritmo, horas frente al periodo anterior, fuerza), Volumen (por deporte con su color, esfuerzo por semana explicado, motivos) y Marcas. En ciclismo, km/h. |
| Objetivos | Tarjeta por objetivo: principal primero, insignia de estado (Por encima lima, En línea lima suave, Por debajo amarillo suave), barra del camino con la cuenta que la explica, razones del estado e hitos que se marcan con un toque. |
| Coach | Usuario en burbuja lima, coach en tarjeta; aviso amarillo fijo si se habla de señales de alarma; propuestas al lado en escritorio, cada una con "Añadir al jueves" y "Descartar". |
| Importar historial | Desde el perfil. Instrucciones en tres pasos, lectura con barra de progreso, resumen (nuevos, repetidos, ilegibles) y deporte para los que no lo dicen. |

## Estados de cada vista

- **Vacío**: `EmptyState`, con una frase y el botón que lo resuelve.
- **Cargando**: `Skeleton` en un `<Suspense>` **por debajo** de `requireAccount()`. No se usa `loading.tsx`: respondería 200 antes de comprobar la sesión y el service worker guardaría esa página.
- **Error**: `ErrorState` con "Reintentar". Si falla la vista entera, `error.tsx` mantiene la navegación.
- **Sin conexión o pendiente de subir**: `SyncIndicator`, en el marco de la app.

## Accesibilidad

- Texto ≥ 4.5:1 y borde de los campos ≥ 3:1: lo comprueba `src/ui/tokens.test.ts`.
- Objetivos táctiles ≥ 44 px, también en selectores: lo comprueba `e2e/design.spec.ts` en las pantallas públicas. Excepción: enlaces dentro de una frase.
- Los estados no dependen solo del color: tachado, borde discontinuo, punto y texto.
- `<button>` y `<a>` reales, `aria-label` en los botones con solo icono, foco visible en lima.

## En qué nos apartamos de Stitch

| Stitch | Aquí | Motivo |
|---|---|---|
| Escritorio en una columna de 390–430 px | Hasta 1.000 px con lateral | Decisión de David (17/12) |
| Selectores de 36 px y texto de 10 px en los chips | 44 px y 11 px | Accesibilidad |
| Borde de campos `#363D48` | `border-control` | Contraste ≥ 3:1 |
| Material Symbols y fuentes de Google | SVG propio y `next/font` | CSP |
| Contraseña de 8 caracteres | 12 | Configuración de seguridad actual |
| Casilla de consentimiento en "Crear cuenta" | Paso propio después de entrar | Decisión de David (17/12): sirve igual para email y para Google |

## Decidido para la Fase 1 (17/12/2026)

- **En parte**: como una hecha, con medio círculo; insignia en lima suave. Nunca en amarillo.
- **Registro sin voz**: formulario según la plantilla del deporte. Solo deporte y día a la vista; el resto, en "Añadir detalle". Subir .FIT/GPX es la segunda opción. La barra de voz no aparece hasta que funciona.
- **Ficha**: esfuerzo y sensaciones del 1 al 10, opcionales. Si no se hizo, seis motivos para elegir con un toque y texto opcional.
- **Fuerza**: repeticiones y peso a la vista; esfuerzo y descanso por serie, tras "Más".

## Pendiente de decidir

Diferencias entre Stitch y `docs/contexto.md` o `docs/modelo-datos.md`. Hasta que David decida, manda el producto: no se quita nada.

| Tema | Diferencia | Fase |
|---|---|---|
| — | Lo que faltaba en reportes y objetivos ya está hecho, siguiendo `docs/contexto.md`. | — |
