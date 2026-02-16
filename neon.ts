import { neon } from '@neondatabase/serverless';

const DATABASE_URL = import.meta.env.VITE_DATABASE_URL;

if (!DATABASE_URL) {
  console.warn('[neon] VITE_DATABASE_URL is not set. Database features will not work.');
}

export const sql = DATABASE_URL ? neon(DATABASE_URL) : null;

export const isNeonEnabled = (): boolean => {
  return !!DATABASE_URL && !!sql;
};
