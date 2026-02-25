"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth";

const schema = z.object({
	email: z.string().email("Enter a valid email"),
	password: z.string().min(1, "Enter your password"),
});

type FormValues = z.infer<typeof schema>;

export default function SignInPage() {
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);

	const form = useForm<FormValues>({
		resolver: zodResolver(schema),
		defaultValues: { email: "", password: "" },
	});

	const onSubmit = async (values: FormValues) => {
		setError(null);
		const result = await authClient.signIn.email({
			email: values.email,
			password: values.password,
		});
		if (result.error) {
			setError(result.error.message ?? "Invalid email or password.");
		} else {
			router.push("/dashboard");
		}
	};

	return (
		<div className="relative w-full max-w-sm">
			<Card className="relative overflow-hidden">
				<BorderBeam size={300} duration={12} />
				<CardHeader className="pb-4 text-center">
					<div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
						<Logo size={40} />
					</div>
					<CardTitle className="font-semibold text-xl">Welcome back</CardTitle>
					<CardDescription>Sign in to your Kairiq account</CardDescription>
				</CardHeader>
				<CardContent>
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
							<FormField
								control={form.control}
								name="email"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Email</FormLabel>
										<FormControl>
											<Input
												type="email"
												placeholder="you@example.com"
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="password"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Password</FormLabel>
										<FormControl>
											<Input
												type="password"
												placeholder="••••••••"
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							{error && (
								<p className="rounded-md bg-destructive/10 px-3 py-2 text-destructive text-sm">
									{error}
								</p>
							)}
							<Button
								type="submit"
								className="w-full"
								disabled={form.formState.isSubmitting}
							>
								{form.formState.isSubmitting ? (
									<span className="flex items-center gap-2">
										<span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
										Signing in…
									</span>
								) : (
									"Sign In"
								)}
							</Button>
						</form>
					</Form>
				</CardContent>
				<CardFooter className="justify-center border-t bg-muted/30 text-muted-foreground text-sm">
					No account?&nbsp;
					<Link
						href="/sign-up"
						className="font-medium text-primary underline-offset-4 hover:underline"
					>
						Sign up free
					</Link>
				</CardFooter>
			</Card>
		</div>
	);
}
