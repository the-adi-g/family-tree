import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

// We tolerate a missing DATABASE_URL at build time (e.g. during `next build`
// on an environment without secrets) by deferring the real connection until
// the first query.
const sqlClient = connectionString
  ? postgres(connectionString, { prepare: false, max: 5 })
  : (null as unknown as ReturnType<typeof postgres>);

export const db = sqlClient
  ? drizzle(sqlClient, { schema })
  : (new Proxy(
      {},
      {
        get() {
          throw new Error(
            "DATABASE_URL is not set; cannot use the database client at runtime.",
          );
        },
      },
    ) as ReturnType<typeof drizzle>);

export { schema };
