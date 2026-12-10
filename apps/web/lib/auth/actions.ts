import { AxiosError } from "axios";
import type {
  AuthResponse,
  ConfirmEmailRequest,
  ConfirmSignupRequest,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
} from "@estudeai/shared-types";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/store";
import { setAuthFlag, clearAuthFlag } from "@/lib/auth/flag-cookie";

/** Extrai a mensagem padronizada do backend ({ message }) para exibir no form. */
export function extractApiError(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const message = (error.response?.data as { message?: string | string[] })
      ?.message;
    if (Array.isArray(message)) return message.join(" ");
    if (typeof message === "string") return message;
  }
  return fallback;
}

/**
 * O cadastro não abre sessão: a API manda um link para o e-mail, e a conta só
 * nasce quando a pessoa abre o link e confirma a senha (`confirmSignup`).
 */
export async function register(payload: RegisterRequest): Promise<void> {
  await api.post<RegisterResponse>("/auth/register", payload);
}

export async function confirmSignup(payload: ConfirmSignupRequest): Promise<void> {
  const { data } = await api.post<AuthResponse>("/auth/signup/confirm", payload);
  useAuthStore.getState().setSession(data.accessToken, data.user);
  setAuthFlag();
}

/** Conta antiga: pede o link de confirmação do e-mail. */
export async function requestEmailConfirmation(): Promise<void> {
  await api.post("/auth/email/confirm-request");
}

/** Abre o link de confirmação com a conta logada e atualiza o usuário. */
export async function confirmEmail(payload: ConfirmEmailRequest): Promise<void> {
  await api.post("/auth/email/confirm", payload);
  const { accessToken, user } = useAuthStore.getState();
  if (accessToken && user) {
    useAuthStore.getState().setSession(accessToken, { ...user, emailVerified: true });
  }
}

export async function login(payload: LoginRequest): Promise<void> {
  const { data } = await api.post<AuthResponse>("/auth/login", payload);
  useAuthStore.getState().setSession(data.accessToken, data.user);
  setAuthFlag();
}

export async function logout(): Promise<void> {
  try {
    await api.post("/auth/logout");
  } finally {
    useAuthStore.getState().clearSession();
    clearAuthFlag();
  }
}
