import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

export function createDb(connectionString: string): Database {
	const sql = postgres(connectionString, {
		max: 1,
		idle_timeout: 0,
		connect_timeout: 30,
		prepare: false,
	});
	return drizzle(sql, { schema });
}

export { schema };
