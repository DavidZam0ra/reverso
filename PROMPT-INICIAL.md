Vamos a empezar **Reverso**, una PWA mobile-first para llevar el control de los entrenamientos (calendario con plan y realidad), con un coach con IA encima. Todo el contexto está en el repo:

- `CLAUDE.md`: principios, stack, arquitectura y convenciones.
- `docs/contexto.md`: el producto completo y el porqué de cada decisión.
- `docs/modelo-datos.md`: esquema PostgreSQL (ya preparado para equipos, aunque hoy no se usen).
- `docs/design.md`: dirección visual "Pista" (tokens de Tailwind, componentes y layout).
- `docs/plan-mvp.md`: fases.

**Antes de escribir código:**

1. Lee esos cinco archivos enteros.
2. El "nuevo AWS Amplify" (Gen 3) se presentó en el re:Invent de diciembre de 2026 y es muy reciente: **no te fíes de lo que sepas de Amplify Gen 1/Gen 2**. Consulta la documentación oficial actual (y, si está disponible, instala la skill de Amplify con `aws agent-toolkit add-skill --skill-name aws-amplify`). Verifica en concreto: cómo se crea el proyecto y el `amplify.jsonc`, cómo se conecta Next.js, cómo funcionan Better Auth y la RLS, cómo se aplican las migraciones SQL, qué región UE usar, qué timeout tienen los route handlers y los límites del plan Basic.
3. Revisa el proyecto **Blurt** (`C:\Users\dzamor02\proyectos\blurt`, sobre todo `apps/api/src/capture/`): de ahí sale el patrón de captura por voz (puertos de transcripción y extracción, el adaptador de Groq con tool calling y el flujo de confirmación). No copies NestJS ni Mongo: lleva el patrón a la arquitectura de este repo. No abras ningún `.env`.
4. Entra en modo plan y propónme:
   - la estructura de carpetas definitiva;
   - la migración inicial (todas las tablas de `docs/modelo-datos.md` + RLS + `can_access_athlete`) y lo que cambiarías del esquema, con su motivo;
   - el plan de la **Fase 0** paso a paso, con lo que necesitas de mí (cuentas, variables de entorno, accesos).
   Hazme las preguntas que tengas **antes** de empezar, todas juntas.

Cuando apruebe el plan, ejecuta la Fase 0 completa. Cierra cada paso con un commit (Conventional Commits) y pásame un resumen corto de lo que queda listo y lo que falta.
