import dotenv from 'dotenv';
import { Pool } from 'pg';
import { seedEmpresaDemo } from './seed-demo';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'conectacomunidad',
});

const run = async (): Promise<void> => {
  try {
    console.log('🌱 Cargando datos demostrativos de ConectaComunidad...');
    await seedEmpresaDemo(pool);
    console.log('✅ Datos demostrativos cargados.');
  } catch (error) {
    console.error('❌ Falló el seed demostrativo:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

void run();
