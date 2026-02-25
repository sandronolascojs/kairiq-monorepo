"use client";

import { AlertCircle, Home, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error("Error:", error);
	}, [error]);

	return (
		<div className="flex min-h-[400px] flex-col items-center justify-center p-4">
			<div className="flex flex-col items-center gap-4 text-center">
				<div className="rounded-full bg-destructive/10 p-4">
					<AlertCircle className="h-8 w-8 text-destructive" />
				</div>
				<h1 className="font-bold text-2xl tracking-tight">
					Something went wrong
				</h1>
				<p className="max-w-md text-muted-foreground">
					{error.message || "An unexpected error occurred. Please try again."}
				</p>
				<div className="flex gap-2">
					<Button onClick={reset} variant="outline" className="gap-2">
						<RefreshCcw className="h-4 w-4" />
						Try again
					</Button>
					<Button asChild className="gap-2">
						<Link href="/">
							<Home className="h-4 w-4" />
							Go home
						</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}
