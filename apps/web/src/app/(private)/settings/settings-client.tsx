"use client";

import {
	LogOut,
	Mail,
	Monitor,
	Moon,
	Palette,
	Shield,
	Sun,
	User,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Session } from "@/lib/auth";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

const THEMES = [
	{ value: "light" as const, label: "Light", icon: Sun },
	{ value: "dark" as const, label: "Dark", icon: Moon },
	{ value: "system" as const, label: "System", icon: Monitor },
];

export function SettingsClient({ session }: { session: NonNullable<Session> }) {
	const { theme, setTheme } = useTheme();

	return (
		<div className="max-w-2xl space-y-6">
			<div>
				<h1 className="font-bold text-2xl">Settings</h1>
				<p className="text-muted-foreground">
					Manage your account and preferences
				</p>
			</div>

			{/* Account */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<User className="h-4 w-4" />
						Account
					</CardTitle>
					<CardDescription>Your profile information</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					<div className="space-y-3">
						<div className="flex items-center gap-3">
							<User className="h-4 w-4 shrink-0 text-muted-foreground" />
							<div>
								<p className="text-muted-foreground text-xs">Name</p>
								<p className="font-medium text-sm">{session.user.name}</p>
							</div>
						</div>
						<div className="flex items-center gap-3">
							<Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
							<div>
								<p className="text-muted-foreground text-xs">Email</p>
								<p className="font-medium text-sm">{session.user.email}</p>
							</div>
						</div>
						<div className="flex items-center gap-3">
							<Shield className="h-4 w-4 shrink-0 text-muted-foreground" />
							<div>
								<p className="text-muted-foreground text-xs">User ID</p>
								<p className="font-mono text-muted-foreground text-sm">
									{session.user.id}
								</p>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* Appearance */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Palette className="h-4 w-4" />
						Appearance
					</CardTitle>
					<CardDescription>Choose your preferred color theme</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="grid grid-cols-3 gap-3">
						{THEMES.map(({ value, label, icon: Icon }) => (
							<button
								type="button"
								key={value}
								onClick={() => setTheme(value)}
								className={cn(
									"flex flex-col items-center gap-2 rounded-lg border p-4 font-medium text-sm transition-colors hover:bg-accent",
									theme === value
										? "border-primary bg-accent text-primary"
										: "border-border text-muted-foreground",
								)}
							>
								<Icon className="h-5 w-5" />
								{label}
							</button>
						))}
					</div>
				</CardContent>
			</Card>

			{/* Sign out */}
			<Card className="border-destructive/40">
				<CardHeader>
					<CardTitle className="text-destructive">Sign Out</CardTitle>
					<CardDescription>
						Sign out of your account on this device.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Separator className="mb-4" />
					<Button
						variant="destructive"
						onClick={() =>
							authClient.signOut({
								fetchOptions: {
									onSuccess: () => {
										window.location.href = "/sign-in";
									},
								},
							})
						}
					>
						<LogOut className="mr-2 h-4 w-4" />
						Sign Out
					</Button>
				</CardContent>
			</Card>
		</div>
	);
}
