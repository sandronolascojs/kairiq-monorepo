import { useCallback, useEffect, useRef, useState } from "react";

/**
 * useLatest - Returns a ref containing the latest value.
 * Useful for accessing the latest value in debounced/stale callbacks.
 */
function useLatest<T>(value: T): React.RefObject<T> {
	const ref = useRef<T>(value);
	ref.current = value;
	return ref;
}

/**
 * useDebounce - A reusable hook that debounces a value.
 *
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @returns The debounced value
 *
 * @example
 * const [search, setSearch] = useState("");
 * const debouncedSearch = useDebounce(search, 500);
 *
 * useEffect(() => {
 *   if (debouncedSearch) {
 *     fetchResults(debouncedSearch);
 *   }
 * }, [debouncedSearch]);
 */
export function useDebounce<T>(value: T, delay = 300): T {
	const [debouncedValue, setDebouncedValue] = useState<T>(value);

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedValue(value);
		}, delay);

		return () => {
			clearTimeout(timer);
		};
	}, [value, delay]);

	return debouncedValue;
}

/**
 * useDebouncedCallback - Returns a debounced version of the callback.
 * Useful for event handlers like onChange where you want to debounce the action.
 *
 * @param callback - The function to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @returns A debounced callback function
 *
 * @example
 * const debouncedSearch = useDebouncedCallback((term: string) => {
 *   searchAPI(term);
 * }, 500);
 *
 * <input onChange={(e) => debouncedSearch(e.target.value)} />
 */
export function useDebouncedCallback<
	T extends (...args: Parameters<T>) => ReturnType<T>,
>(callback: T, delay = 300): (...args: Parameters<T>) => void {
	const callbackRef = useLatest(callback);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const debouncedCallback = useCallback(
		(...args: Parameters<T>) => {
			if (timeoutRef.current) {
				clearTimeout(timeoutRef.current);
			}

			timeoutRef.current = setTimeout(() => {
				callbackRef.current(...args);
			}, delay);
		},
		[delay],
	);

	useEffect(() => {
		return () => {
			if (timeoutRef.current) {
				clearTimeout(timeoutRef.current);
			}
		};
	}, []);

	return debouncedCallback;
}
