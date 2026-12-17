---
name: "Reverso · Pista"
description: "Sistema de diseño oscuro de alto contraste para Reverso, app móvil deportiva orientada a lectura en exterior y registro rápido."
---

# DESIGN.md · Reverso (dirección "Pista")

## Overview
Reverso es una app móvil (PWA) en español para llevar el control de tus entrenamientos: un calendario donde planificas, registras lo que hiciste de verdad (y por qué no hiciste lo que tocaba) y ves cómo vas. Encima, un coach con IA. Sirve para cualquier deporte; nació del cuaderno de papel de un triatleta.

Usuario: deportista amateur que registra el entreno justo al acabar, con el móvil en la mano, a menudo en la calle o en un vestuario. Quiere rapidez, números claros y sentir que progresa.

Personalidad: deportiva, directa y con datos. Oscura y de alto contraste, como la pantalla de un reloj deportivo. Motivadora sin ser infantil. Nada de gradientes decorativos ni emojis.

## Plataforma y layout
- Mobile-first, ancho base 390 px. En escritorio, contenido centrado con ancho máximo.
- Navegación inferior fija con 4 pestañas: Calendario, Objetivos, Reportes, Coach. El perfil, desde el avatar del calendario.
- Barra de captura "Cuéntame tu entreno…" con botón de micrófono, siempre a mano en el calendario.
- Objetivos táctiles de al menos 44 px (`min-h-[44px] min-w-[44px]`). Contraste de texto de al menos 4.5:1.

## Colors
La paleta "Pista" usa fondo neutro profundo `#0D0F12` (nunca negro puro para evitar halación), superficies elevadas `#171A1F` y `#23272E`, y lima `#C8F53A` como acento principal.

**Cambios introducidos en el rediseño (Fase 2):**
- Se eleva `text-muted` de `#9AA2AF` a `#B0B8C5` para garantizar contraste >= 4.5:1 sobre `#171A1F` y `#23272E` en lectura exterior.
- Se añade `on-accent` (`#0D0F12`) y pares `on-<familia>` explícitos para cada color de deporte.
- Se refuerza `border-strong` (`#363D48`) para delimitar celdas y controles bajo sol directo.

```yaml
colors:
  bg: "#0D0F12"
  on-bg: "#F2F4F7"
  surface: "#171A1F"
  on-surface: "#F2F4F7"
  surface-2: "#23272E"
  on-surface-2: "#F2F4F7"
  nav: "#111418"
  on-nav: "#F2F4F7"
  border: "#252B34"
  border-strong: "#363D48"
  text: "#F2F4F7"
  text-muted: "#B0B8C5"
  accent: "#C8F53A"
  on-accent: "#0D0F12"
  accent-soft: "#2C3610"
  on-accent-soft: "#D9FA6B"
  warn: "#F2C94C"
  on-warn: "#0D0F12"
  warn-soft: "#33290D"
  on-warn-soft: "#F7D977"
  changed: "#FF5C7A"
  on-changed: "#0D0F12"
  danger: "#FF6B5E"
  on-danger: "#0D0F12"
  sport-run: "#C8F53A"
  sport-run-bg: "#2C3610"
  sport-water: "#3DD6F5"
  sport-water-bg: "#0F3440"
  sport-bike: "#FF8A3D"
  sport-bike-bg: "#3D2310"
  sport-strength: "#B9A3FF"
  sport-strength-bg: "#2A2245"
  sport-combat: "#FF6B5E"
  sport-combat-bg: "#3F1A17"
  sport-racket: "#F59BEA"
  sport-racket-bg: "#3A1736"
  sport-team: "#5FA8FF"
  sport-team-bg: "#14284A"
  sport-mind: "#7EE0B5"
  sport-mind-bg: "#123A2C"
  sport-mountain: "#C9CED6"
  sport-mountain-bg: "#2A2F37"
```

## Typography
- UI: **Space Grotesk**. Títulos de pantalla en 700, 28–30 px, MAYÚSCULAS, tracking −0.02em, con un "eyebrow" encima (11 px, 600, mayúsculas, lima).
- Números (ritmos, tiempos, pesos, %): **JetBrains Mono** 700 con `tabular-nums`. Son protagonistas.
- Cuerpo 13–16 px; etiquetas 11–12 px en `text-muted` (`#B0B8C5`).

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.6px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.2px
  title-sm:
    fontFamily: "Space Grotesk"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
  body-md:
    fontFamily: "Space Grotesk"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "Space Grotesk"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label-eyebrow:
    fontFamily: "Space Grotesk"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Space Grotesk"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
  mono-xl:
    fontFamily: "JetBrains Mono"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 26px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
```

## Layout & Spacing
Espaciado en múltiplos de 4 px. Margen lateral móvil de 16 px (`page-margin`), separación vertical entre tarjetas de 12–16 px y relleno interno de tarjetas de 16 px.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  touch: 44px
```

## Elevation & Depth
Superficies tonales planas sin sombras difusas ni desenfoques (`backdrop-blur` prohibido). La jerarquía se construye por contraste tonal (`bg` -> `surface` -> `surface-2`) y bordes nítidos de 1 px (`border` y `border-strong`).

## Shapes
Radios consistentes: tarjetas 14 px, segmentados 10 px, celdas del calendario 8 px, chips 4 px, píldoras redondas.

```yaml
rounded:
  chip: 4px
  cell: 8px
  seg: 10px
  card: 14px
  pill: 9999px
```

## Motion & Micro-interaction
Transiciones rápidas y secas (100–150 ms) solo en color, opacidad y escala sutil al pulsar.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy
Textos en español, tono cercano, directo y breve. Verbos de acción claros ("Guardar entreno", "Añadir al jueves", "Crear cuenta"). Cifras siempre en `tabular-nums`.

## Componentes clave
- **Celda de calendario**: chips por sesión. Hecho = fondo del color del deporte + texto en color del deporte. Planificado = borde discontinuo sin fondo. Cambiado = fondo + punto rosa (`changed`) y etiqueta clara en el detalle del día. No hecho = gris (`surface-2`) y tachado. Viaje = trama rayada diagonal gris oscura + etiqueta amarilla ("Madrid"). Hoy = borde lima de 2 px.
- **Tarjeta de detalle del día activo (nuevo en Fase 2)**: debajo del calendario mensual, muestra las sesiones del día seleccionado o de hoy en filas táctiles de >= 44 px para abrir o registrar con un toque sin depender de chips minúsculos.
- **Badges de estado**: Cumplida (lima sólido), En línea (lima suave), Un poco por debajo (amarillo suave).
- **Barra de objetivo**: 12 px, pista `surface-2`, relleno lima, % grande en mono debajo.
- **Gráficas**: líneas de 2.5 px en lima con punto final; comparación en gris discontinuo; objetivo como línea blanca discontinua; periodos fuera como banda amarilla al 10 %.
- **Coach**: burbujas del usuario en lima; respuestas del coach en tarjeta oscura; las propuestas de sesión, en una tarjeta con un botón de acción de >= 44 px.

## Estados vacíos, de carga y de error
- **Mes o lista sin entrenos**: tarjeta centrada en `surface` con mensaje breve y botón primario de >= 44 px para registrar el primer entreno o crear un objetivo.
- **Carga y sincronización (Garmin / voz)**: esqueletos planos en `surface-2` con pulso sutil de opacidad (sin gradientes); si el reloj está sincronizando, mostrar una píldora discreta junto al origen ("Sincronizando con Garmin…").
- **Error de micrófono o red**: aviso en `surface` con borde `danger`, explicación directa en español y botón de reintento o entrada manual de >= 44 px.

## Modales y hojas inferiores (*bottom sheets*)
- Para acciones contextuales rápidas ("Añadir motivo" de sesión no hecha, editar un parcial en registro por voz o crear objetivo), usar una hoja inferior anclada abajo sobre fondo `bg` atenuado (sin `backdrop-blur`), con superficie `surface`, radio superior `card` (14 px), asa de arrastre centrada y botón de cierre/confirmación >= 44 px.

## Comportamiento PWA en escritorio
- En pantallas anchas (>= 640 px), centrar toda la aplicación en una columna de ancho máximo `390 px` (o `430 px` máximo) sobre fondo `bg` (`#0D0F12`), manteniendo la barra de navegación inferior y la barra de voz alineadas al mismo ancho centrado.

## Reglas que no se rompen
- El calendario (plan frente a realidad) es el corazón de la app.
- Los estados no se distinguen solo por color: también por tachado, borde discontinuo o punto.
- El amarillo solo para viajes/vacaciones y avisos.
- Textos en español, tono cercano y breve.
- Nada de gradientes decorativos ni emojis.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
