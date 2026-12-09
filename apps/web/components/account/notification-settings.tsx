"use client";

import { useState } from "react";
import axios from "axios";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import {
  INACTIVITY_DAY_OPTIONS,
  type InactivityDays,
  type NotificationSettingsDto,
} from "@estudeai/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useNotificationSettings,
  useSendTestEmail,
  useUpdateNotificationSettings,
} from "@/lib/notifications/api";

const SELECT_CLASS =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-field outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:opacity-50 sm:w-auto";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** Fuso do navegador; cai no de São Paulo se o navegador não informar. */
function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
  } catch {
    return "America/Sao_Paulo";
  }
}

/**
 * C2 — lembretes por e-mail. Tudo nasce desligado (opt-in). "Desativar todos"
 * desliga com um clique; o mesmo efeito tem o link de descadastro do e-mail.
 */
export function NotificationSettings() {
  const query = useNotificationSettings();

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-11 w-40" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-col items-start gap-3">
          Não deu para carregar suas preferências.
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  // A key recria o formulário quando o salvo muda (ex.: "Desativar todos").
  return <SettingsForm key={JSON.stringify(query.data)} saved={query.data} />;
}

function SettingsForm({ saved }: { saved: NotificationSettingsDto }) {
  const update = useUpdateNotificationSettings();
  const test = useSendTestEmail();
  const [draft, setDraft] = useState<NotificationSettingsDto>(saved);

  const anyOn = draft.inactivityEnabled || draft.weeklySummaryEnabled;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<NotificationSettingsDto>) => setDraft({ ...draft, ...patch });

  function save(next: NotificationSettingsDto, message: string) {
    // O fuso acompanha o navegador de quem salva.
    update.mutate(
      { ...next, timezone: browserTimeZone() },
      {
        onSuccess: () => toast.success(message),
        onError: () => toast.error("Não deu para salvar. Tente de novo."),
      },
    );
  }

  function sendTest() {
    test.mutate(undefined, {
      onSuccess: () => toast.success("E-mail de teste enviado. Confira sua caixa de entrada."),
      onError: (error) =>
        toast.error(
          axios.isAxiosError(error) && error.response?.status === 429
            ? "Limite de testes atingido. Tente daqui a uma hora."
            : "Não deu para enviar o teste.",
        ),
    });
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        save(draft, "Preferências salvas.");
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-medium">Canal</legend>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="radio" name="channel" checked readOnly className="accent-primary size-4" />
          <Mail className="text-muted-foreground size-4" aria-hidden="true" />
          E-mail
        </label>
        <label className="text-muted-foreground flex min-h-11 items-center gap-3 text-sm">
          <input type="radio" name="channel" disabled className="size-4" />
          WhatsApp (em breve)
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-medium">O que receber</legend>
        <div className="flex flex-col gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <Checkbox
              checked={draft.inactivityEnabled}
              onCheckedChange={(checked) => set({ inactivityEnabled: checked === true })}
            />
            Lembrete quando eu ficar sem estudar
          </label>
          <div className="flex flex-wrap items-center gap-3 pl-7">
            <Label htmlFor="inactivity-days">Depois de</Label>
            <select
              id="inactivity-days"
              className={SELECT_CLASS}
              value={draft.inactivityDays}
              disabled={!draft.inactivityEnabled}
              onChange={(event) =>
                set({ inactivityDays: Number(event.target.value) as InactivityDays })
              }
            >
              {INACTIVITY_DAY_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {days} dias
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox
            checked={draft.weeklySummaryEnabled}
            onCheckedChange={(checked) => set({ weeklySummaryEnabled: checked === true })}
          />
          Resumo da semana, toda segunda-feira
        </label>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="send-hour">Horário de envio</Label>
        <select
          id="send-hour"
          className={SELECT_CLASS}
          value={draft.sendHour}
          disabled={!anyOn}
          onChange={(event) => set({ sendHour: Number(event.target.value) })}
        >
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {String(hour).padStart(2, "0")}:00
            </option>
          ))}
        </select>
        <span className="text-muted-foreground text-sm">no fuso {browserTimeZone()}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!dirty || update.isPending} className="max-sm:h-11">
          {update.isPending ? "Salvando…" : "Salvar"}
        </Button>
        {saved.inactivityEnabled || saved.weeklySummaryEnabled ? (
          <Button
            type="button"
            variant="outline"
            className="max-sm:h-11"
            disabled={update.isPending}
            onClick={() =>
              save(
                { ...saved, inactivityEnabled: false, weeklySummaryEnabled: false },
                "Lembretes desativados.",
              )
            }
          >
            Desativar todos
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="max-sm:h-11"
          disabled={test.isPending}
          onClick={sendTest}
        >
          {test.isPending ? "Enviando…" : "Enviar e-mail de teste"}
        </Button>
      </div>

      <p className="text-muted-foreground text-sm">
        Usamos só seu e-mail e a data do seu último estudo para isso. Todo e-mail
        tem um link para descadastrar.
      </p>
    </form>
  );
}
