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
	name: z.string().min(1, "Enter your name"),
	email: z.string().email("Enter a valid email"),
	password: z.string().min(8, "Password must be at least 8 characters"),
});

type FormValues = z.infer<typeof schema>;

export default function SignUpPage() {
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);

	const form = useForm<FormValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "", email: "", password: "" },
	});

	const onSubmit = async (values: FormValues) => {
		setError(null);
		const result = await authClient.signUp.email({
			name: values.name,
			email: values.email,
			password: values.password,
		});
		if (result.error) {
			setError(result.error.message ?? "Could not create account.");
		} else {
			router.push("/dashboard");
		}
	};

	return (
		<div className="relative w-full max-w-sm">
			<Card className="relative overflow-hidden">
				<BorderBeam
					size={300}
					duration={14}
					colorFrom="#a78bfa"
					colorTo="#60a5fa"
				/>
				<CardHeader className="pb-4 text-center">
					<div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center">
						<Logo size={40} />
					</div>
					<CardTitle className="font-semibold text-xl">
						Create account
					</CardTitle>
					<CardDescription>
						Start tracking your App Store rankings
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Name</FormLabel>
										<FormControl>
											<Input placeholder="Your name" {...field} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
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
												placeholder="Min. 8 characters"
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
										Creating account…
									</span>
								) : (
									"Create Account"
								)}
							</Button>
						</form>
					</Form>
				</CardContent>
				<CardFooter className="justify-center border-t bg-muted/30 text-muted-foreground text-sm">
					Already have an account?&nbsp;
					<Link
						href="/sign-in"
						className="font-medium text-primary underline-offset-4 hover:underline"
					>
						Sign in
					</Link>
				</CardFooter>
			</Card>
		</div>
	);
}
