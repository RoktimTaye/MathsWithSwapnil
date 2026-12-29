import mysql from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { getEnv } from '../env.js';
import * as wpSchema from './wp-schema.js';

let pool: mysql.Pool | null = null;
let wpDb: MySql2Database<typeof wpSchema> | null = null;

function getPool(): mysql.Pool {
  if (pool) return pool;

  const env = getEnv();
  if (!env.WP_DB_HOST || !env.WP_DB_USER || !env.WP_DB_PASSWORD || !env.WP_DB_NAME) {
    throw new Error(
      'Missing WordPress MySQL configuration: set WP_DB_HOST, WP_DB_USER, WP_DB_PASSWORD, and WP_DB_NAME'
    );
  }

  pool = mysql.createPool({
    host: env.WP_DB_HOST,
    port: env.WP_DB_PORT,
    user: env.WP_DB_USER,
    password: env.WP_DB_PASSWORD,
    database: env.WP_DB_NAME,
    connectionLimit: 5,
    waitForConnections: true,
    enableKeepAlive: true,
    ssl: env.WP_DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });

  return pool;
}

export function getWpDb(): MySql2Database<typeof wpSchema> {
  if (wpDb) return wpDb;
  wpDb = drizzle(getPool(), { schema: wpSchema, mode: 'default' });
  return wpDb;
}

export async function closeWpDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    wpDb = null;
  }
}
