import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ProfileDto,
  PublicAchievementDto,
} from "@estudeai/shared-types";
import { api } from "@/lib/api/client";

export const achievementKeys = {
  mine: () => ["me", "achievements"] as const,
  profile: () => ["me", "profile"] as const,
};

export function useMyAchievements() {
  return useQuery({
    queryKey: achievementKeys.mine(),
    queryFn: async () => (await api.get<PublicAchievementDto[]>("/me/achievements")).data,
  });
}

export function useProfile() {
  return useQuery({
    queryKey: achievementKeys.profile(),
    queryFn: async () => (await api.get<ProfileDto>("/me/profile")).data,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (profile: ProfileDto) =>
      (await api.put<ProfileDto>("/me/profile", profile)).data,
    onSuccess: (profile) => {
      queryClient.setQueryData(achievementKeys.profile(), profile);
      // O nome aparece nas conquistas: a lista relê.
      void queryClient.invalidateQueries({ queryKey: achievementKeys.mine() });
    },
  });
}
