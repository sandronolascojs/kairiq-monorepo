"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAppByIdInput {
	id: string;
}

export function useAppById(
	input: UseAppByIdInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.apps.getById.queryOptions({ id: input.id }),
		staleTime: options?.staleTime,
	});
}
