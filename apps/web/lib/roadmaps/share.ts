import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ShareSettingsDto,
  UpdateShareSettingsRequestDto,
} from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

export const shareKeys = {
  settings: (roadmapId: string) => ["roadmaps", roadmapId, "share"] as const,
};

/** GET /roadmap/:id/share — só o dono. */
export function useShareSettings(roadmapId: string, enabled = true) {
  return useQuery({
    queryKey: shareKeys.settings(roadmapId),
    queryFn: async () =>
      (await api.get<ShareSettingsDto>(`/roadmap/${roadmapId}/share`)).data,
    enabled,
  });
}

/** PUT /roadmap/:id/share — publicar, despublicar, mostrar ou não o progresso. */
export function useUpdateShare(roadmapId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: UpdateShareSettingsRequestDto) =>
      (await api.put<ShareSettingsDto>(`/roadmap/${roadmapId}/share`, request)).data,
    onSuccess: (settings) => {
      queryClient.setQueryData(shareKeys.settings(roadmapId), settings);
    },
  });
}
