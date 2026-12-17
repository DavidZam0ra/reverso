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

## Decisiones para la Fase 1

Lo que Stitch no dibuja o cambia frente a `docs/contexto.md` está en "Pendiente de decidir", en `docs/design.md`. Para empezar el calendario hacen falta las cinco filas de la Fase 1.
