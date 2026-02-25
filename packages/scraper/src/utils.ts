/**
 * Utility functions for scrapers
 *
 * Pure timing/randomization utilities — no external dependencies.
 */

/** Random integer between min and max (inclusive) */
export function randInt(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Base value ± random spread */
export function jitter(base: number, spread: number): number {
	return Math.max(0, base + randInt(-spread, spread));
}

/** Promise-based delay */
export function sleep(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, Math.max(0, ms)));
}
