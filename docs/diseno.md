# Diseño: dirección "Pista"

> Elegida por Jorge y David el 16/12/2026. Pantallas de referencia (canvas de diseño): https://claude.ai/artifact/9B1Dqnf5uqJHfMSQ92XZ89
> Pantallas: Calendario · Ficha de sesión · Registro por voz · Gimnasio · Objetivos · Reportes · Coach · Crear cuenta · Perfil.

## Principios

- **Mobile-first.** Se diseña para 390 px de ancho; en escritorio, contenido centrado con `max-width` y navegación lateral. PWA instalable.
- **Oscuro por defecto.** Alto contraste para leer en la calle justo después de entrenar. (Modo claro: más adelante, con los mismos tokens.)
- **Los números mandan.** Ritmos, tiempos y pesos en monoespaciada, grandes y en negrita.
- **Un color por deporte**, siempre el mismo en calendario, gráficas y fichas.
- **Registrar rápido.** La barra "Cuéntame tu entreno…" con el botón de micrófono está siempre a mano en el calendario.
- Detalles propios: los periodos fuera (vacaciones, viajes) se pintan con una trama rayada, como el fluorescente de la hoja de Jorge, con la etiqueta en amarillo.

## Tokens

```css
:root {
  /* Superficies */
  --bg:            #0D0F12;
  --surface:       #171A1F;
  --surface-2:     #23272E;
  --nav:           #111418;
  --border:        #232831;
  --border-strong: #2E343D;

  /* Texto */
  --text:          #F2F4F7;
  --text-muted:    #9AA2AF;   /* ≥ 4.5:1 sobre --bg y --surface */
  --text-faint:    #7A8290;   /* solo números de días fuera de mes */

  /* Acento y estados */
  --accent:        #C8F53A;   /* lima: acción principal, "hecho", "en línea" */
  --accent-on:     #0D0F12;
  --accent-soft:   #2C3610;
  --accent-dim:    #5E7320;   /* barras por debajo del objetivo */
  --warn:          #F2C94C;   /* periodos fuera, "por debajo" */
  --warn-soft:     #3A3112;
  --changed:       #FF5C7A;   /* punto de sesión cambiada, grabando */

  /* Deportes: texto / fondo del chip */
  --swim:  #3DD6F5; --swim-bg:  #0F3440;
  --bike:  #FF8A3D; --bike-bg:  #3D2310;
  --run:   #C8F53A; --run-bg:   #2C3610;
  --other: #B9A3FF; --other-bg: #2A2245;   /* complementarios: pádel, golf, gimnasio… */

  /* Forma */
  --radius:    14px;  /* tarjetas */
  --radius-sm: 10px;  /* segmentados, tiles */
  --radius-xs: 6px;   /* celdas del calendario */
  --radius-chip: 4px;
  --space: 4px;       /* escala: 4 8 10 12 14 16 20 24 28 */

  /* Tipografía */
  --font-ui:  'Space Grotesk', system-ui, sans-serif;
  --font-num: 'JetBrains Mono', ui-monospace, monospace;
}
```

- Títulos de pantalla: Space Grotesk 700, 30 px, MAYÚSCULAS, `letter-spacing: -0.02em`. Encima, un "eyebrow" de 11 px, 600, mayúsculas y en `--accent`.
- Cuerpo: 13–16 px. Etiquetas: 10.5–11 px en `--text-muted`.
- Números: JetBrains Mono 700 (19–22 px en tiles, 11–12 px en chips).

## Componentes

| Componente | Notas |
|---|---|
| Celda de calendario | 62 px de alto, `--surface`, radio 6. Chips por sesión: **hecho** = fondo del deporte; **plan** = borde discontinuo sin fondo; **cambiado** = fondo + punto `--changed`; **no hecho** = `--surface-2` y tachado. Hoy: borde 2 px `--accent`. |
| Periodo fuera | Trama `repeating-linear-gradient(-45deg, #1B1F25 0 5px, #222830 5px 10px)` + etiqueta `--warn`. |
| Tile de resumen | Número mono + etiqueta muted. |
| Tarjeta | `--surface`, borde `--border`, radio 14, padding 12–14. |
| Badge de estado | Píldora: Cumplida (lima sólido), En línea (`--accent-soft` + lima), Por debajo (`--warn-soft` + `--warn`). |
| Gráficas de líneas (reportes) | Trazo 2.5 px; serie actual en lima con punto final; comparación (mes anterior) en gris discontinuo; objetivo como línea blanca discontinua al 55 %; periodos fuera como banda amarilla al 10 %. Etiquetas de ejes en mono 9.5 px. |
| Gráfica de parciales | Barras verticales; más alto = más rápido; línea discontinua del objetivo; lima si cumple, `--accent-dim` si no. |
| Barra de objetivo | 12 px, fondo `--surface-2`, relleno `--accent`, % en mono debajo. |
| Barra de captura | Píldora fija sobre la navegación: texto "Cuéntame tu entreno…" + botón mic circular 44 px en lima. |
| Navegación | 4 pestañas abajo: Calendario, Objetivos, Reportes, Coach. Icono de trazo + etiqueta 11 px; activa en lima. |
| Chat del coach | Usuario: burbuja lima. Coach: tarjeta oscura; las propuestas de sesión van en una tarjeta con botón "Añadir al jueves". |

## Color por deporte (con decenas de deportes)

No hay 70 colores distinguibles. El color va por **familia** de deporte, y cada deporte se diferencia por su **icono y nombre**:

| Familia | Ejemplos | Color (texto / fondo del chip) |
|---|---|---|
| Carrera | correr, trail, atletismo | `#C8F53A` / `#2C3610` |
| Agua | natación, aguas abiertas, remo, surf | `#3DD6F5` / `#0F3440` |
| Ciclismo | carretera, gravel, MTB, rodillo | `#FF8A3D` / `#3D2310` |
| Fuerza | gimnasio, crossfit, calistenia | `#B9A3FF` / `#2A2245` |
| Combate | boxeo, artes marciales | `#FF6B5E` / `#3F1A17` |
| Raqueta | pádel, tenis, bádminton | `#F59BEA` / `#3A1736` |
| Equipo | fútbol, baloncesto, vóley | `#5FA8FF` / `#14284A` |
| Cuerpo y mente | yoga, pilates, movilidad | `#7EE0B5` / `#123A2C` |
| Montaña y otros | senderismo, escalada, golf… | `#C9CED6` / `#2A2F37` |

- Triatlón/brick: se muestran las dos sesiones con sus colores.
- El amarillo (`--warn`) queda reservado para viajes, vacaciones y avisos: ninguna familia lo usa.
- El usuario puede cambiar el color de cualquiera de sus deportes (`user_sports.color_override`), eligiendo de una paleta cerrada que ya cumple el contraste.
- Los chips nunca dependen solo del color: llevan el nombre corto del deporte y, donde quepa, su icono.

## Accesibilidad

- Texto normal ≥ 4.5:1. Las parejas de color de los deportes cumplen sobre su fondo.
- Objetivos táctiles ≥ 44 px.
- Estados no solo por color: el tachado, el borde discontinuo y el punto complementan el color.
- Botones reales (`<button>`, `<a>`), `aria-label` en los botones con solo icono.
