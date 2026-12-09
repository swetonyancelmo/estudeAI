import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  NotificationSettingsDto,
  UnsubscribeResultDto,
} from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

export const notificationKeys = {
  settings: () => ["me", "notifications"] as const,
};

/** GET /me/notifications — preferências de lembrete da conta. */
export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationKeys.settings(),
    queryFn: async () =>
      (await api.get<NotificationSettingsDto>("/me/notifications")).data,
  });
}

/** PUT /me/notifications. */
export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: NotificationSettingsDto) =>
      (await api.put<NotificationSettingsDto>("/me/notifications", settings)).data,
    onSuccess: (settings) => {
      queryClient.setQueryData(notificationKeys.settings(), settings);
    },
  });
}

/** POST /me/notifications/test — lembrete de exemplo para o próprio e-mail. */
export function useSendTestEmail() {
  return useMutation({
    mutationFn: async () => {
      await api.post("/me/notifications/test");
    },
  });
}

/** POST /public/unsubscribe — sem login, pelo token do link do e-mail. */
export async function unsubscribe(token: string): Promise<UnsubscribeResultDto> {
  return (await api.post<UnsubscribeResultDto>("/public/unsubscribe", { token })).data;
}
