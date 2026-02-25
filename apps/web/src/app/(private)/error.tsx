"use client";

import { AlertCircle, Home, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function PrivateError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error("Private route error:", error);
	}, [error]);

	return (
		<div className="container flex min-h-[60vh] flex-col items-center justify-center py-12">
			<div className="flex flex-col items-center gap-4 text-center">
				<div className="rounded-full bg-destructive/10 p-4">
					<AlertCircle className="h-8 w-8 text-destructive" />
				</div>
				<h1 className="font-bold text-2xl tracking-tight">
					Something went wrong
				</h1>
				<p className="max-w-md text-muted-foreground">
					{error.message || "An error occurred while loading this page."}
				</p>
				<div className="flex gap-2">
					<Button onClick={reset} variant="outline" className="gap-2">
						<RefreshCcw className="h-4 w-4" />
						Try again
					</Button>
					<Button asChild className="gap-2">
						<Link href="/dashboard">
							<Home className="h-4 w-4" />
							Dashboard
						</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}
