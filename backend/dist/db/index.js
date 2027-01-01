import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema.js';
import { getEnv } from '../env.js';
export function getDb(useDirect = false) {
    const env = getEnv();
    const directUrl = env.DATABASE_URL_UNPOOLED || env.DIRECT_URL;
    const url = useDirect && directUrl ? directUrl : env.DATABASE_URL;
    const sql = neon(url);
    return drizzle(sql, { schema });
}
