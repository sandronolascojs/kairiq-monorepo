import { env } from "@kairiq-monorepo/env/web";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
	baseURL: env.NEXT_PUBLIC_SERVER_URL,
});

export type Session = typeof authClient.$Infer.Session;
export type User = Session["user"];

export const useSession = authClient.useSession.bind(authClient);
