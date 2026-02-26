import { neon } from '@neondatabase/serverless';

export const handler = async () => {
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const result = await sql`SELECT key, value FROM app_data`;
    const data = result.reduce((acc, row) => ({
      ...acc,
      [row.key.replace('camasi_', '').replace('_db', '').replace('_data', '')]: row.value
    }), {});
    return { statusCode: 200, body: JSON.stringify(data) };
  } catch (error) {
    return { statusCode: 200, body: JSON.stringify({}) };
  }
};
