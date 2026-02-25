import { requireSession } from "@/lib/auth/server";
import { SettingsClient } from "./settings-client";

// Server Component — session is fetched server-side (no client-side flash)
// Only the theme switcher + sign-out button are client-interactive (settings-client.tsx)
export default async function SettingsPage() {
	const session = await requireSession();
	return <SettingsClient session={session} />;
}
