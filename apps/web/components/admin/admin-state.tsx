import { Lock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isForbidden } from "@/lib/admin/api";

/** Estados de erro comuns da área interna: sem acesso ou falha de rede. */
export function AdminError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isForbidden(error)) {
    return (
      <Alert>
        <Lock />
        <AlertTitle>Área restrita</AlertTitle>
        <AlertDescription>Esta conta não tem acesso à área interna.</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="destructive">
      <AlertTitle>Não deu para carregar</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        A API não respondeu. Tente de novo em instantes.
        <Button variant="outline" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      </AlertDescription>
    </Alert>
  );
}
