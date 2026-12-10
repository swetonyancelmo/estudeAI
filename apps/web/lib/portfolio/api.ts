import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PortfolioChecklistDto, PortfolioItemId } from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

const KEY = ["portfolio", "checklist"] as const;

export function usePortfolioChecklist() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () =>
      (await api.get<PortfolioChecklistDto>("/portfolio/checklist")).data,
  });
}

/** Marca na hora (otimista) e desfaz se a API recusar. */
export function useTogglePortfolioItem(onError: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: PortfolioItemId; done: boolean }) =>
      (await api.put<PortfolioChecklistDto>(`/portfolio/checklist/${id}`, { done })).data,
    // Um por vez: respostas fora de ordem não podem desfazer um clique mais novo.
    scope: { id: "portfolio-checklist" },
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      queryClient.setQueryData<PortfolioChecklistDto>(KEY, (current) => {
        const others = (current?.completed ?? []).filter((item) => item !== id);
        return { completed: done ? [...others, id] : others };
      });
    },
    onError: () => {
      onError();
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
}
