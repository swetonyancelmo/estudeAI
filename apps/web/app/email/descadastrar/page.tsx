import type { Metadata } from "next";
import { Wordmark } from "@/components/brand/wordmark";
import { UnsubscribeForm } from "./unsubscribe-form";

export const metadata: Metadata = {
  title: "Descadastrar dos lembretes",
  robots: { index: false, follow: false },
};

/** Link de descadastro dos e-mails: funciona sem login, pelo token. */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="flex flex-1 flex-col">
      <header className="px-5 py-3 sm:px-10">
        <Wordmark href="/" />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 pb-20">
        <h1>Descadastrar dos lembretes</h1>
        <UnsubscribeForm token={typeof token === "string" ? token : ""} />
      </main>
    </div>
  );
}
