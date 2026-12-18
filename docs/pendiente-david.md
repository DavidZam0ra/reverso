# Lo que tiene que hacer David a mano

En este orden. Los pasos 1 a 3 desbloquean el resto.

## 1. Primer despliegue de prueba

Crea la app en AWS (`eu-north-1`) con su base de datos. Puede tardar hasta una hora la primera vez.

```powershell
aws login
aws amplifygen3 app list      # comprueba que entras
aws amplifygen3 create        # crea la app "reverso"
aws amplifygen3 deploy        # despliega en preview
```

Apunta la dirección de la web (`Visit:`) y la del backend (`AMPLIFY_BACKEND_URL`), que sale con:

```powershell
aws amplifygen3 deployment get --id <id-del-despliegue> --output json
```

## 2. Entrar con Google

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials), configura la pantalla de consentimiento y crea un "ID de cliente de OAuth" de tipo **Aplicación web**.
2. En "URIs de redireccionamiento autorizados" pon una por backend:
   - `http://localhost:3001/auth/callback/google`
   - `<AMPLIFY_BACKEND_URL de preview>/auth/callback/google`
   - `<AMPLIFY_BACKEND_URL de producción>/auth/callback/google` (cuando exista)
3. Guarda el secreto en local, en `.secrets/client_secrets.env` (no se sube al repo): `GOOGLE_CLIENT_SECRET=…`
4. Guárdalo en AWS (lo pide por pantalla sin mostrarlo):
   `aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND --env preview`, y lo mismo con `--env production`.
5. Pásale a Claude **solo el ID de cliente**, nunca el secreto. Lo añade a `amplify.jsonc` y prueba el flujo.

Haz los pasos 3 y 4 antes del 5: sin el secreto, ni el entorno local arranca ni el despliegue sale.

## 3. Política de privacidad

El texto de `/privacidad` es un borrador. Antes de que entre nadie más, decide:

1. Quién es el responsable (nombre o empresa).
2. Un email de contacto.
3. Si el texto te parece bien. Son datos de salud: conviene que lo vea alguien que sepa de RGPD.

## 4. Despliegue automático desde GitHub

1. En AWS IAM, crea el proveedor OIDC `token.actions.githubusercontent.com` con audiencia `sts.amazonaws.com`.
2. Crea un rol que solo acepte estos dos `sub`:
   - `repo:DavidZam0ra/reverso:environment:production`
   - `repo:DavidZam0ra/reverso:environment:preview`
3. En GitHub → Settings → Secrets and variables → Actions: secreto `AWS_DEPLOY_ROLE_ARN` con el ARN del rol, y variable `AMPLIFY_DEPLOY_ENABLED` = `true`.

Desde ese momento, cada push a `main` despliega en producción.

## 5. Aviso diario para que la base de datos no se pause

1. Genera un secreto de 32 caracteres o más: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. Guárdalo en AWS: `aws amplifygen3 var set CRON_SECRET --secret --env production`
3. Guarda el mismo en GitHub como secreto `CRON_SECRET`, y la dirección de producción como secreto `PRODUCTION_APP_URL`.

## 6. Activar la IA (notas de voz y texto, y el coach)

Sin esto la app funciona entera, pero sin la barra de voz ni el coach.

1. Crea una cuenta en [Groq](https://console.groq.com) y una clave en API Keys.
2. En la consola de Groq, pon un límite de gasto mensual (por ejemplo, 10 $). La app tiene además su propio tope: `AI_MONTHLY_BUDGET_USD`, 5 $ si no lo cambias.
3. Busca en la configuración de datos de Groq la opción de no guardar las peticiones (retención cero) y actívala si está disponible para tu cuenta. Son datos de salud.
4. Guarda la clave en AWS (te la pide sin mostrarla): `aws amplifygen3 var set GROQ_API_KEY --secret --env preview`, y lo mismo con `--env production`.
5. En local, ponla en `.env.local` (no se sube al repo) y reinicia `aws amplifygen3 local run`.

Groq procesa los datos en EE. UU.: la página de privacidad ya lo dice. Revísalo en el paso 3.

## 7. Garmin

Hay dos caminos:

1. **API personal (para probar, sin aprobación).** Cada persona genera su propia clave en Garmin Connect (`connect.garmin.com/app/settings/personalApiToken`) y solo da acceso a sus datos. Solo lectura, token de 24 h, la clave caduca en 30, 90 o 180 días o en un año. Garmin dice que «no está pensada para apps comerciales con varios usuarios»: vale para Jorge y para ti mientras probamos. Pendiente: decidir si se programa y leer las condiciones que se aceptan al crear la clave.
2. **Nivel Starter (para abrir la app a más gente).** Pide acceso al [Garmin Connect Developer Program](https://developer.garmin.com/gc-developer-program/) (Activity API). Piden datos de la empresa y del uso. Cuando te lo aprueben, pásame lo que te den **sin las claves**; las claves van a AWS con `var set … --secret`.

Mientras tanto, Jorge puede subir sus `.fit` uno a uno o el zip de su cuenta de Garmin desde Perfil → Importar historial.

## Decisiones pendientes

1. **Strava en importar historial.** El importador lee cualquier zip con `.fit`, `.gpx` o `.tcx`, y eso incluye el zip que Strava te deja descargar. `CLAUDE.md` prohíbe Strava (por su API) y `docs/contexto.md` pide revisar sus condiciones para este caso. Por eso la pantalla solo nombra Garmin. ¿La nombramos también?
2. **El `.csv` del historial.** Aún no se lee: el de Strava es suyo y el de Garmin no trae entrenos. Dime si lo necesitas.
3. **Cuota del plan gratis.** 200.000 tokens y 100 peticiones al mes. Calculo que una pregunta al coach gasta entre 5.000 y 15.000 tokens (sin medir aún con Groq de verdad): saldrían unas 15–40 preguntas al mes. ¿Te vale?
