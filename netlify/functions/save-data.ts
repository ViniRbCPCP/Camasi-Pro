import { neon } from '@neondatabase/serverless';

export const handler = async (event: any) => {
  const sql = neon(process.env.DATABASE_URL!);
  const { key, value } = JSON.parse(event.body);
  try {
    await sql`CREATE TABLE IF NOT EXISTS app_data (key TEXT PRIMARY KEY, value JSONB)`;
    await sql`INSERT INTO app_data (key, value) VALUES (${key}, ${value}) 
              ON CONFLICT (key) DO UPDATE SET value = ${value}`;
    return { statusCode: 200, body: 'Salvo com sucesso' };
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify(error) };
  }
};
