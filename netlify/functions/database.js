const { neon } = require('@neondatabase/serverless');

exports.handler = async (event) => {
  const sql = neon(process.env.DATABASE_URL);
  const method = event.httpMethod;

  try {
    // Cria a tabela se não existir (apenas para exemplo simplificado)
    await sql`CREATE TABLE IF NOT EXISTS app_data (id TEXT PRIMARY KEY, content TEXT)`;

    if (method === 'GET') {
      const rows = await sql`SELECT * FROM app_data`;
      return { statusCode: 200, body: JSON.stringify(rows) };
    }

    if (method === 'POST') {
      const { id, content } = JSON.parse(event.body);
      await sql`INSERT INTO app_data (id, content) VALUES (${id}, ${content}) 
                ON CONFLICT (id) DO UPDATE SET content = ${content}`;
      return { statusCode: 200, body: 'Salvo com sucesso' };
    }
  } catch (error) {
    return { statusCode: 500, body: error.toString() };
  }
};