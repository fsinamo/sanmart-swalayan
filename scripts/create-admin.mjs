import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('Error: DATABASE_URL belum diset.');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const hash = await bcrypt.hash('admin', 10);
    const res = await pool.query(
      `INSERT INTO users (username, password_hash, role, is_active)
       VALUES ($1, $2, 'ADMIN', TRUE)
       ON CONFLICT (username)
       DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'ADMIN', is_active = TRUE
       RETURNING id, username, role, is_active`,
      ['admin', hash]
    );
    console.log('USER ADMIN BERHASIL DIBUAT / DIPERBARUI:', res.rows[0]);

    const list = await pool.query(
      'SELECT id, username, role, is_active FROM users ORDER BY id ASC'
    );
    console.log('\nDaftar user di database saat ini:');
    for (const u of list.rows) {
      console.log(`- [${u.id}] ${u.username} | role: ${u.role} | aktif: ${u.is_active}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
