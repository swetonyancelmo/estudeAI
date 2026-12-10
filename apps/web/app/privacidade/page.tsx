import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

export const metadata: Metadata = {
  title: "Privacidade | estudeAI",
  description: "Quais dados o estudeAI guarda, para quê, e o que você controla.",
};

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "O que guardamos",
    items: [
      "Conta: seu e-mail e a senha em forma cifrada (nunca a senha em si). Quem entra com Google não tem senha aqui: guardamos o e-mail e o identificador da conta Google, sem nome, foto ou contatos.",
      "Estudo: o roadmap, as etapas concluídas, o andamento dos materiais, o tempo de estudo por dia, as anotações que você escreve e os itens que marca no checklist de portfólio.",
      "Registros de uso: cadastro, roadmap criado, primeira etapa concluída, dias em que você abriu o app, roadmap publicado quantas vezes um link público foi aberto e qual opção de momento foi escolhida na página inicial. Só o tipo do registro, a data e, quando houver, o id da conta ou do roadmap.",
    ],
  },
  {
    title: "O que não guardamos",
    items: [
      "Nenhum dado sensível (saúde, religião, origem, opinião política e afins).",
      "Nenhum endereço IP, navegador ou localização nos registros de uso.",
      "Nenhuma ferramenta de anúncio ou de rastreamento de terceiros. Não vendemos nem repassamos dados.",
    ],
  },
  {
    title: "Para que usamos",
    items: [
      "Fazer o app funcionar: mostrar seu roadmap, seu progresso e sua meta da semana.",
      "Entender se o produto ajuda (por exemplo, quantas pessoas concluem a primeira etapa ou voltam na segunda semana). Esses números são vistos só de forma agregada, por quem mantém o projeto.",
      "Mandar lembretes por e-mail, só se você ligar em Sua conta.",
    ],
  },
  {
    title: "O que você controla",
    items: [
      "Lembretes por e-mail: desligados até você ligar; todo e-mail tem link para descadastrar.",
      "Roadmap público: privado até você publicar; despublicar tira a página do ar na hora.",
      "Nome nas conquistas: opcional; apagar o nome tira ele de todas as conquistas.",
      "Apagar um roadmap apaga as etapas, anotações e o tempo de estudo dele.",
    ],
  },
];

/** C4 — aviso de coleta (LGPD), linkado no cadastro. */
export default function PrivacyPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-border bg-card border-b px-5 py-2 sm:px-10">
        <Wordmark href="/" />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <div className="flex flex-col gap-2">
          <h1>Privacidade</h1>
          <p className="text-muted-foreground">
            O estudeAI guarda só o necessário para o app funcionar e para sabermos se ele
            ajuda. Em linguagem direta:
          </p>
        </div>
        {SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-3">
            <h2 className="text-xl">{section.title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-muted-foreground text-sm">
          Dúvidas ou pedido de exclusão da conta e dos dados: fale com quem mantém o projeto.
          Voltar para o <Link href="/" className="underline underline-offset-2">início</Link>.
        </p>
      </main>
    </div>
  );
}
