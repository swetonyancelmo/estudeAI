import type { Metadata } from "next";
import { EmailVerification } from "@/components/account/email-verification";
import { NotificationSettings } from "@/components/account/notification-settings";
import { PublicNameForm } from "@/components/account/public-name-form";
import { MyAchievements } from "@/components/achievements/my-achievements";

export const metadata: Metadata = {
  title: "Sua conta",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
      <header className="flex flex-col gap-2">
        <h1>Sua conta</h1>
      </header>
      <EmailVerification />
      <section aria-labelledby="lembretes" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="lembretes">Lembretes</h2>
          <p className="text-muted-foreground">
            Um empurrão quando você parar de estudar e um resumo curto da semana.
            Desligados até você ligar.
          </p>
        </div>
        <NotificationSettings />
      </section>
      <section aria-labelledby="conquistas" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="conquistas">Conquistas</h2>
          <p className="text-muted-foreground">
            Registros de progresso das estações e trilhas que você concluiu, com página
            pública para compartilhar.
          </p>
        </div>
        <PublicNameForm />
        <MyAchievements />
      </section>
    </div>
  );
}
