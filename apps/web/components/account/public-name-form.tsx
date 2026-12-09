"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PUBLIC_NAME_MAX, type ProfileDto } from "@estudeai/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile, useUpdateProfile } from "@/lib/achievements/api";

/**
 * C3 — nome nas conquistas. Vazio = as conquistas não mostram nome. O nome é
 * lido na hora em que alguém abre a página, então apagar aqui tira o nome de
 * todas as conquistas já compartilhadas.
 */
export function PublicNameForm() {
  const query = useProfile();
  if (query.isPending) return <Skeleton className="h-11 w-full max-w-sm" aria-busy="true" />;
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-col items-start gap-3">
          Não deu para carregar seu perfil.
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return <NameForm key={query.data.publicName ?? ""} saved={query.data} />;
}

function NameForm({ saved }: { saved: ProfileDto }) {
  const update = useUpdateProfile();
  const [name, setName] = useState(saved.publicName ?? "");
  const dirty = name.trim() !== (saved.publicName ?? "");

  function save(publicName: string | null, message: string) {
    update.mutate(
      { publicName },
      {
        onSuccess: () => toast.success(message),
        onError: () => toast.error("Não deu para salvar. Tente de novo."),
      },
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save(name.trim() || null, name.trim() ? "Nome salvo." : "Nome removido das conquistas.");
      }}
    >
      <Label htmlFor="public-name">Nome nas conquistas (opcional)</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          id="public-name"
          value={name}
          maxLength={PUBLIC_NAME_MAX}
          autoComplete="name"
          placeholder="Deixe vazio para não mostrar"
          aria-describedby="public-name-hint"
          onChange={(event) => setName(event.target.value)}
          className="max-w-sm"
        />
        <Button type="submit" disabled={!dirty || update.isPending}>
          {update.isPending ? "Salvando…" : "Salvar"}
        </Button>
        {saved.publicName && (
          <Button
            type="button"
            variant="outline"
            disabled={update.isPending}
            onClick={() => save(null, "Nome removido das conquistas.")}
          >
            Não mostrar meu nome
          </Button>
        )}
      </div>
      <p id="public-name-hint" className="text-muted-foreground text-sm">
        Aparece só nas páginas de conquista que você compartilhar. Seu e-mail nunca aparece.
      </p>
    </form>
  );
}
