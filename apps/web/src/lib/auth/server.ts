import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient, type Session } from "./client";

async function getRequestHeaders(): Promise<Record<string, string>> {
	const headersList = await headers();
	const headersObj: Record<string, string> = {};
	headersList.forEach((value, key) => {
		headersObj[key] = value;
	});
	return headersObj;
}

export async function getSession(): Promise<Session | null> {
	const headersObj = await getRequestHeaders();

	const { data: session } = await authClient.getSession({
		fetchOptions: { headers: headersObj, credentials: "include" },
	});

	return session ?? null;
}

export async function requireSession() {
	const session = await getSession();
	if (!session?.user) {
		redirect("/sign-in");
	}
	return session;
}

export async function requireGuest() {
	const session = await getSession();
	if (session?.user) {
		redirect("/dashboard");
	}
}

export type { Session, User } from "./client";
