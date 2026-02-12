import * as schema from './schema';

// Use Neon serverless driver in production, node-postgres locally.
// Auto-detects based on DATABASE_URL or explicit DB_DRIVER env var.
const isNeon =
  process.env.DB_DRIVER === 'neon' ||
  (!process.env.DB_DRIVER && (process.env.DATABASE_URL?.includes('.neon.tech') ?? false));

let db: ReturnType<typeof import('drizzle-orm/node-postgres').drizzle>;

if (isNeon) {
  // Dynamic imports so node-postgres isn't bundled in prod (and vice versa)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { neon } = require('@neondatabase/serverless') as typeof import('@neondatabase/serverless');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require('drizzle-orm/neon-http') as typeof import('drizzle-orm/neon-http');
  const sql = neon(process.env.DATABASE_URL!);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db = drizzle(sql, { schema }) as any;
} else {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pool } = require('pg') as typeof import('pg');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('drizzle-orm/node-postgres') as typeof import('drizzle-orm/node-postgres');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL! });
  db = drizzle(pool, { schema });
}

export { db };
