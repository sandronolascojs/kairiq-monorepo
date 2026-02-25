"use client";

import { LogOut, Monitor, Moon, Sun, User } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useMounted } from "@/hooks";
import { authClient } from "@/lib/auth/client";

function ThemeToggle() {
	const { setTheme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" className="h-8 w-8">
					<Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
					<Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
					<span className="sr-only">Toggle theme</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onClick={() => setTheme("light")}>
					<Sun className="mr-2 h-4 w-4" />
					Light
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => setTheme("dark")}>
					<Moon className="mr-2 h-4 w-4" />
					Dark
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => setTheme("system")}>
					<Monitor className="mr-2 h-4 w-4" />
					System
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function TopbarActionsPlaceholder() {
	return (
		<div className="flex items-center gap-3" aria-hidden="true">
			<Skeleton className="h-8 w-8 shrink-0 rounded-md" />
			<Skeleton className="h-8 w-24 rounded-md" />
		</div>
	);
}

export function Topbar() {
	const mounted = useMounted();
	const { data: session } = authClient.useSession();

	return (
		<header className="flex h-14 items-center justify-between border-b bg-background px-4">
			<div className="flex items-center gap-3">
				<SidebarTrigger />
			</div>

			<div className="flex items-center gap-3">
				{!mounted ? (
					<TopbarActionsPlaceholder />
				) : (
					<>
						<ThemeToggle />
						{session?.user ? (
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button variant="ghost" size="sm" className="gap-2">
										<User className="h-4 w-4" />
										<span className="text-sm">{session.user.name}</span>
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuItem
										onClick={() => authClient.signOut()}
										className="text-destructive"
									>
										<LogOut className="mr-2 h-4 w-4" />
										Sign out
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						) : (
							<Button variant="outline" size="sm" asChild>
								<a href="/sign-in">Sign in</a>
							</Button>
						)}
					</>
				)}
			</div>
		</header>
	);
}
