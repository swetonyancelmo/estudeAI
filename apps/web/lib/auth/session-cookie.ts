import { cookies } from "next/headers";
import { AUTH_FLAG_COOKIE } from "@/lib/auth/flag-cookie";

/** Só para decidir o que mostrar no servidor; não autentica nada. */
export async function hasSessionCookie(): Promise<boolean> {
  return (await cookies()).has(AUTH_FLAG_COOKIE);
}
