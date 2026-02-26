const { neon } = require('@neondatabase/serverless');

exports.handler = async (event) => {
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS app_data (id TEXT PRIMARY KEY, content TEXT)`;
    if (event.httpMethod === 'GET') {
      const rows = await sql`SELECT * FROM app_data`;
      return { statusCode: 200, body: JSON.stringify(rows) };
    }
    if (event.httpMethod === 'POST') {
      const { id, content } = JSON.parse(event.body);
      await sql`INSERT INTO app_data (id, content) VALUES (${id}, ${content}) ON CONFLICT (id) DO UPDATE SET content = ${content}`;
      return { statusCode: 200, body: 'Sucesso' };
    }
  } catch (e) {
    return { statusCode: 500, body: e.toString() };
  }
};