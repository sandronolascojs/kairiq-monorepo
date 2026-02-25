/**
 * @kairiq-monorepo/cache
 *
 * Centralized KV cache manager for Cloudflare Workers.
 *
 * Exports:
 *   CacheManager   — typed KV wrapper with get/set/getOrSet/SWR helpers
 *   CacheKeys      — namespaced key builders for all cache domains
 *   CacheTTL       — TTL constants in seconds (derived from app.constants.ts)
 */
export { CacheManager } from "./cache-manager";
export type { CacheEntry, CacheGetResult } from "./cache-manager";
export { CacheKeys, CacheTTL } from "./cache-keys";
