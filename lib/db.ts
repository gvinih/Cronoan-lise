import { Pool } from "pg";

const globalForDb = globalThis as unknown as { pool?: Pool };
const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV === "production") {
  console.warn("DATABASE_URL is not configured.");
}
export const db = globalForDb.pool ?? (connectionString ? new Pool({
  connectionString,
  ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
  max: 5,
}) : null);
if (process.env.NODE_ENV !== "production" && db) globalForDb.pool = db;
