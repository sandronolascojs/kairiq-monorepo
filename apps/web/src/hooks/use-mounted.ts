"use client";

import { useEffect, useState } from "react";

/**
 * Returns true only after the component has mounted on the client.
 * Use to avoid rendering client-only UI (e.g. Radix dropdowns, theme-dependent content)
 * during SSR and initial hydration, preventing hydration mismatches.
 */
export function useMounted(): boolean {
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	return mounted;
}
