/**
 * Reusable column helpers for Drizzle schemas
 *
 * Conventions:
 *   - All IDs: CUID2 via @paralleldrive/cuid2
 *   - All column names: snake_case
 *   - All tables get id, created_at, updated_at by default
 */

import { createId } from "@paralleldrive/cuid2";
import { text, timestamp } from "drizzle-orm/pg-core";

// ─── ID Column ────────────────────────────────────────────────────────────────
// CUID2 primary key — generated at insert time via $defaultFn

export function id() {
	return text("id")
		.primaryKey()
		.$defaultFn(() => createId());
}

// ─── Timestamp Columns ────────────────────────────────────────────────────────

export function createdAt() {
	return timestamp("created_at", { mode: "date" }).defaultNow().notNull();
}

export function updatedAt() {
	return timestamp("updated_at", { mode: "date" })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull();
}

// ─── Common Patterns ──────────────────────────────────────────────────────────

/** Standard columns every table should have */
export function baseColumns() {
	return {
		id: id(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	} as const;
}

/** Columns for snapshot/log tables (id + created, no updated) */
export function snapshotColumns() {
	return {
		id: id(),
		createdAt: createdAt(),
	} as const;
}
