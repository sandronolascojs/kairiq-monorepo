/**
 * System Config Schema
 *
 * Key-value runtime configuration. Change a row → pipeline adapts instantly.
 * No redeploy needed.
 *
 * Seeded with defaults on first migration. See DEFAULT_SYSTEM_CONFIG in types.
 *
 * Indexes:
 *   - (key) — unique lookup
 */
import { pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

import { id, createdAt, updatedAt } from "../utils/columns";

// ─── System Config ────────────────────────────────────────────────────────────

export const systemConfig = pgTable(
	"system_config",
	{
		id: id(),
		key: text("key").notNull(),
		value: text("value").notNull(),
		description: text("description"),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [uniqueIndex("system_config_key_idx").on(t.key)],
);
