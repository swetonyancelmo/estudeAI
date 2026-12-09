import type { Metadata } from "next";
import { NotificationSettings } from "@/components/account/notification-settings";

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
    </div>
  );
}
