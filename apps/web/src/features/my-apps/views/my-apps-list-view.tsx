"use client";

import { memo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryState } from "nuqs";
import {
	useAppsArchive,
	useAppsCreate,
	useAppsList,
} from "@/features/my-apps/api";
import { appsPageParams } from "@/lib/search-params";
import Link from "next/link";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { DataPagination } from "@/components/ui/data-pagination";
import { toast } from "sonner";
import { Plus, ExternalLink, Smartphone, Archive, KeyRound } from "lucide-react";
import { getCountryFlag } from "@/config/constants";
import { STALE } from "@/lib/query-client";

const APP_ID_REGEX = /id(\d+)/;
const NUMERIC_REGEX = /^\d+$/;

function extractAppId(input: string): string {
	const match = input.match(APP_ID_REGEX);
	return match ? match[1] : input.trim();
}

const APPS_SKELETON = (
	<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{Array.from({ length: 3 }).map((_, i) => (
			<Card key={i}>
				<CardContent className="pt-6">
					<Skeleton className="h-20 w-full" />
				</CardContent>
			</Card>
		))}
	</div>
);

const addAppSchema = z.object({
	appIdOrUrl: z.string().min(1, "Enter an App Store URL or app ID"),
});
type AddAppFormValues = z.infer<typeof addAppSchema>;

const AppCard = memo(function AppCard({
	app,
	onArchive,
}: {
	app: {
		id: string;
		appName: string;
		developerName: string;
		iconUrl: string;
		category: string | null;
		defaultCountry: string;
		appStoreUrl: string;
		_count: { keywords: number };
	};
	onArchive: (id: string) => void;
}) {
	return (
		<Card className="group transition-colors hover:border-primary/30">
		<CardContent className="pt-4">
			<div className="flex items-start gap-3">
				<Image
					src={app.iconUrl}
					alt=""
					width={52}
					height={52}
					className="shrink-0 rounded-xl"
					unoptimized
				/>
				<div className="min-w-0 flex-1">
					<p className="truncate font-medium leading-tight">{app.appName}</p>
					<p className="truncate text-xs text-muted-foreground">
						{app.developerName}
					</p>
					<div className="mt-1.5 flex items-center gap-2">
						{app.category && (
							<Badge
								variant="secondary"
								className="px-1.5 text-[10px]"
							>
								{app.category}
							</Badge>
						)}
						<span className="text-xs text-muted-foreground">
							{getCountryFlag(app.defaultCountry)}
						</span>
					</div>
				</div>
			</div>
			<div className="mt-4 flex items-center justify-between border-t pt-3">
				<div className="flex items-center gap-1.5 text-sm text-muted-foreground">
					<KeyRound className="h-3.5 w-3.5" />
					<span>{app._count.keywords} keywords</span>
				</div>
				<div className="flex gap-1">
					<Button variant="outline" size="sm" asChild>
						<Link href={`/apps/${app.id}`}>View</Link>
					</Button>
					<Button variant="ghost" size="icon" className="h-8 w-8" asChild>
						<a
							href={app.appStoreUrl}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Open in App Store"
						>
							<ExternalLink className="h-3.5 w-3.5" />
						</a>
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-8 w-8 text-muted-foreground hover:text-destructive"
						onClick={() => onArchive(app.id)}
						aria-label="Archive app"
					>
						<Archive className="h-3.5 w-3.5" />
					</Button>
				</div>
			</div>
		</CardContent>
	</Card>
	);
});

export function MyAppsListView() {
	const [dialog, setDialog] = useQueryState("dialog", appsPageParams.dialog);
	const [page, setPage] = useQueryState("page", appsPageParams.page);

	const dialogOpen = dialog === "add";
	const setDialogOpen = (open: boolean) => setDialog(open ? "add" : null);

	const apps = useAppsList({ page: page ?? 1 }, { staleTime: STALE.medium });
	const createApp = useAppsCreate();
	const archiveApp = useAppsArchive();

	const form = useForm<AddAppFormValues>({
		resolver: zodResolver(addAppSchema),
		defaultValues: { appIdOrUrl: "" },
	});

	const onSubmit = (values: AddAppFormValues) => {
		const appId = extractAppId(values.appIdOrUrl);
		if (!appId || !NUMERIC_REGEX.test(appId)) {
			form.setError("appIdOrUrl", {
				message: "Could not extract a valid numeric app ID",
			});
			return;
		}
		createApp.mutate(
			{ appId, country: "US" },
			{
				onSuccess: () => {
					setDialogOpen(false);
					form.reset();
					toast.success("App added to tracking");
				},
				onError: (err) => toast.error(err.message),
			},
		);
	};

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div>
					<h1 className="text-2xl font-bold">My Apps</h1>
					<p className="text-muted-foreground">
						Apps you are tracking in the App Store
					</p>
				</div>

				<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
					<DialogTrigger asChild>
						<Button>
							<Plus className="mr-2 h-4 w-4" />
							Add App
						</Button>
					</DialogTrigger>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Track a New App</DialogTitle>
							<DialogDescription>
								Enter an App Store URL or app ID (trackId) to start tracking.
							</DialogDescription>
						</DialogHeader>
						<Form {...form}>
							<form
								onSubmit={form.handleSubmit(onSubmit)}
								className="space-y-4"
							>
								<FormField
									control={form.control}
									name="appIdOrUrl"
									render={({ field }) => (
										<FormItem>
											<FormLabel>App Store URL or ID</FormLabel>
											<FormControl>
												<Input
													placeholder="https://apps.apple.com/.../id123456789 or 123456789"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<DialogFooter>
									<Button type="submit" disabled={createApp.isPending}>
										{createApp.isPending ? "Looking up..." : "Add App"}
									</Button>
								</DialogFooter>
							</form>
						</Form>
					</DialogContent>
				</Dialog>
			</div>

			{apps.isLoading ? (
				APPS_SKELETON
			) : apps.data && apps.data.items.length > 0 ? (
				<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
					{apps.data.items.map((app) => (
						<AppCard
							key={app.id}
							app={app}
							onArchive={(id) =>
								archiveApp.mutate(
									{ id },
									{ onSuccess: () => toast.success("App archived") },
								)
							}
						/>
					))}
				</div>
			) : (
				<Card>
					<CardContent className="flex flex-col items-center justify-center py-16">
						<Smartphone className="mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-lg font-medium">No apps tracked yet</p>
						<p className="mb-4 text-sm text-muted-foreground">
							Add your first app to start tracking keyword rankings.
						</p>
						<Button onClick={() => setDialogOpen(true)}>
							<Plus className="mr-2 h-4 w-4" />
							Add Your First App
						</Button>
					</CardContent>
				</Card>
			)}

			{apps.data && apps.data.totalPages > 1 ? (
				<DataPagination
					page={apps.data.page}
					totalPages={apps.data.totalPages}
					onPageChange={(p) => setPage(p)}
				/>
			) : null}
		</div>
	);
}
