"use client";

import { AlertCircle, RefreshCcw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error("Global error:", error);
	}, [error]);

	return (
		<html lang="en">
			<body className="bg-background">
				<div className="flex min-h-screen flex-col items-center justify-center p-4">
					<div className="flex flex-col items-center gap-4 text-center">
						<div className="rounded-full bg-destructive/10 p-4">
							<AlertCircle className="h-8 w-8 text-destructive" />
						</div>
						<h1 className="font-bold text-2xl tracking-tight">
							Something went wrong
						</h1>
						<p className="text-muted-foreground">
							An unexpected error occurred. Please try again.
						</p>
						<Button onClick={reset} className="gap-2">
							<RefreshCcw className="h-4 w-4" />
							Try again
						</Button>
					</div>
				</div>
			</body>
		</html>
	);
}
