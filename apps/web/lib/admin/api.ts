import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LinkReportDto, ProductMetricsDto, ReportedShareDto } from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

export const adminKeys = {
  links: () => ["admin", "links"] as const,
  metrics: () => ["admin", "metrics"] as const,
  reportedShares: () => ["admin", "reported-shares"] as const,
};

/** 403 = conta sem acesso à área interna (ADMIN_EMAILS na API). */
export function isForbidden(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 403;
}

export function useLinkReport() {
  return useQuery({
    queryKey: adminKeys.links(),
    queryFn: async () => (await api.get<LinkReportDto>("/admin/links")).data,
    retry: (count, error) => !isForbidden(error) && count < 2,
  });
}

/** C4 — funil de produto (eventos próprios, sem ferramenta paga). */
export function useProductMetrics() {
  return useQuery({
    queryKey: adminKeys.metrics(),
    queryFn: async () => (await api.get<ProductMetricsDto>("/admin/metrics")).data,
    retry: (count, error) => !isForbidden(error) && count < 2,
  });
}

/** V14 — roadmaps públicos denunciados, para revisar e despublicar. */
export function useReportedShares() {
  return useQuery({
    queryKey: adminKeys.reportedShares(),
    queryFn: async () => (await api.get<ReportedShareDto[]>("/admin/reported-shares")).data,
    retry: (count, error) => !isForbidden(error) && count < 2,
  });
}

export function useUnpublishShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (slug: string) => {
      await api.post(`/admin/reported-shares/${encodeURIComponent(slug)}/unpublish`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.reportedShares() }),
  });
}
