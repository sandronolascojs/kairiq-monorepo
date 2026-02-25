/**
 * Cache Manager — Cloudflare KV Edge Cache
 *
 * Provides a typed, namespace-aware wrapper around Cloudflare KV with:
 *   - Automatic JSON serialization / deserialization
 *   - TTL enforcement via KV's native `expirationTtl`
 *   - Namespaced key builders to avoid collisions
 *   - In-flight request deduplication to prevent cache stampede
 *   - stale-while-revalidate helper for background refresh
 *
 * Usage:
 *   const cache = new CacheManager(env.KV_CACHE);
 *   const data = await cache.getOrSet(
 *     CacheKeys.keyword("fitness", "US"),
 *     () => fetchFromDb(keyword, country),
 *     CACHE_TTL_KEYWORD_SEARCH_HOURS * 3600,
 *   );
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CacheEntry<T> {
	data: T;
	cachedAt: number; // Unix ms
	ttlSeconds: number;
}

export type CacheGetResult<T> =
	| { hit: true; data: T; age: number }
	| { hit: false };

// ─── Cache Manager ────────────────────────────────────────────────────────────

export class CacheManager {
	private inflightRequests = new Map<string, Promise<unknown>>();

	constructor(private readonly kv: KVNamespace) {}

	/**
	 * Get a cached value. Returns `{ hit: false }` if missing or expired.
	 * Age is in seconds — useful for stale-while-revalidate checks.
	 */
	async get<T>(key: string): Promise<CacheGetResult<T>> {
		const raw = await this.kv.get<CacheEntry<T>>(key, "json");

		if (raw === null) return { hit: false };

		const age = Math.floor((Date.now() - raw.cachedAt) / 1000);
		return { hit: true, data: raw.data, age };
	}

	/**
	 * Set a value in cache with an explicit TTL in seconds.
	 * KV enforces expiration natively — no cleanup needed.
	 */
	async set<T>(key: string, data: T, ttlSeconds: number): Promise<void> {
		const entry: CacheEntry<T> = {
			data,
			cachedAt: Date.now(),
			ttlSeconds,
		};

		await this.kv.put(key, JSON.stringify(entry), {
			expirationTtl: ttlSeconds,
		});
	}

	/**
	 * Delete a specific cache key.
	 */
	async invalidate(key: string): Promise<void> {
		await this.kv.delete(key);
	}

	/**
	 * Get a value, or compute+store it if missing.
	 * Includes in-flight request deduplication to prevent cache stampede.
	 *
	 * @param key        Cache key (use CacheKeys.* helpers)
	 * @param fetcher    Async function to compute the value on cache miss
	 * @param ttlSeconds How long to cache the value
	 */
	async getOrSet<T>(
		key: string,
		fetcher: () => Promise<T>,
		ttlSeconds: number,
	): Promise<T> {
		const cached = await this.get<T>(key);
		if (cached.hit) return cached.data;

		// Check if there's already an in-flight request for this key
		const existing = this.inflightRequests.get(key) as Promise<T> | undefined;
		if (existing) {
			return existing;
		}

		// Create new request and track it
		const fetchPromise = fetcher()
			.then(async (data) => {
				await this.set(key, data, ttlSeconds);
				return data;
			})
			.finally(() => {
				// Clean up the in-flight tracking
				this.inflightRequests.delete(key);
			});

		this.inflightRequests.set(key, fetchPromise);
		return fetchPromise;
	}

	/**
	 * Stale-while-revalidate pattern:
	 * Returns cached data immediately (even if stale), and optionally
	 * triggers a background refresh if the data is older than `staleAfterSeconds`.
	 *
	 * Use this for user-facing queries where latency matters more than freshness:
	 *   - Return immediately with stale data
	 *   - Background-refresh using `ctx.waitUntil()` if available
	 *
	 * @param key               Cache key
	 * @param fetcher           Function to recompute the value
	 * @param ttlSeconds        Hard expiry (KV will delete after this)
	 * @param staleAfterSeconds Soft threshold — trigger refresh if age exceeds this
	 * @param waitUntil         Optional CF `waitUntil` for background refresh
	 */
	async getOrSetSwr<T>(
		key: string,
		fetcher: () => Promise<T>,
		ttlSeconds: number,
		staleAfterSeconds: number,
		waitUntil?: (promise: Promise<unknown>) => void,
	): Promise<{ data: T; stale: boolean }> {
		const cached = await this.get<T>(key);

		if (!cached.hit) {
			// Check for in-flight request on cold miss
			const existing = this.inflightRequests.get(key) as Promise<T> | undefined;
			if (existing) {
				const data = await existing;
				return { data, stale: false };
			}

			// Cold miss — fetch synchronously
			const fetchPromise = fetcher().then(async (data) => {
				await this.set(key, data, ttlSeconds);
				return data;
			});

			this.inflightRequests.set(key, fetchPromise);
			fetchPromise.finally(() => {
				this.inflightRequests.delete(key);
			});

			const data = await fetchPromise;
			return { data, stale: false };
		}

		const isStale = cached.age > staleAfterSeconds;

		if (isStale) {
			// Check for existing refresh in progress
			if (!this.inflightRequests.has(key)) {
				// Stale hit — return immediately, refresh in background
				const refreshPromise = fetcher().then(async (data) => {
					await this.set(key, data, ttlSeconds);
					return data;
				});

				this.inflightRequests.set(key, refreshPromise);
				refreshPromise.finally(() => {
					this.inflightRequests.delete(key);
				});

				if (waitUntil) {
					waitUntil(refreshPromise);
				}
			}
		}

		return { data: cached.data, stale: isStale };
	}

	/**
	 * List all keys with a given prefix. Useful for bulk invalidation.
	 * Note: KV list is eventually consistent — use sparingly.
	 */
	async listKeys(prefix: string): Promise<string[]> {
		const result = await this.kv.list({ prefix });
		return result.keys.map((k) => k.name);
	}

	/**
	 * Invalidate all keys with a given prefix.
	 * Useful for user-level cache busting (e.g. invalidate all data for a user).
	 */
	async invalidatePrefix(prefix: string): Promise<number> {
		const keys = await this.listKeys(prefix);
		await Promise.all(keys.map((k) => this.kv.delete(k)));
		return keys.length;
	}
}
