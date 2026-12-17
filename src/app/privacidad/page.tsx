import { CURRENT_POLICY_VERSION } from "@/domain/account/consent";
import { Card } from "@/ui/Card";
import { Page } from "@/ui/Page";

export const metadata = { title: "Privacidad · Reverso" };

/** Draft: the owner has to review it, and name who is responsible, before anyone else signs up. */
export default function PrivacyPage() {
  return (
    <Page eyebrow={`Versión ${CURRENT_POLICY_VERSION}`} title="Privacidad">
      <p>
        <strong>Borrador pendiente de revisión.</strong> Falta indicar quién es el responsable y cómo contactar.
      </p>
      <Card title="Qué guardamos">
        <p>Tu email, tu perfil y lo que registras: entrenamientos, sensaciones, pulsaciones, molestias y notas.</p>
      </Card>
      <Card title="Para qué">
        <p>Para mostrarte tu plan, lo que has hecho y tu progreso. Lo tratamos porque tú lo aceptas.</p>
      </Card>
      <Card title="Dónde">
        <p>En servidores de Amazon Web Services en la Unión Europea (Estocolmo).</p>
      </Card>
      <Card title="Inteligencia artificial">
        <p>
          Solo si la usas. Tus notas de voz o de texto, y lo que preguntes al coach con los datos que necesita para
          responder, se envían a Groq, en Estados Unidos. No enviamos tu nombre ni tu email, y no guardamos los audios.
        </p>
      </Card>
      <Card title="Tus derechos">
        <p>Desde tu perfil puedes descargar tus datos y borrar tu cuenta con todo su contenido.</p>
      </Card>
    </Page>
  );
}
