import { requireGuest } from "@/lib/auth/server";

export default async function PublicLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	await requireGuest();

	return (
		<div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
			{children}
		</div>
	);
}
