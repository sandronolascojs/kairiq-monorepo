import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requireSession } from "@/lib/auth/server";

export default async function PrivateLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	await requireSession();

	return (
		<SidebarProvider>
			<AppSidebar />
			<SidebarInset>
				<Topbar />
				<main className="flex-1 overflow-y-auto bg-muted/10 p-6">
					{children}
				</main>
			</SidebarInset>
		</SidebarProvider>
	);
}
