import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import type { LinkReportDto, ProductMetricsDto } from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

export const adminKeys = {
  links: () => ["admin", "links"] as const,
  metrics: () => ["admin", "metrics"] as const,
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
