/**
 * @file prisma.js
 * @brief Initializes and exports the Prisma ORM client for PostgreSQL.
 * @details Loads environment variables from `.env`, validates `DATABASE_URL`,
 *          and creates a `pg` connection pool with the `PrismaPg` adapter.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

if (!process.env.DATABASE_URL) {
    console.error("CRITICAL ERROR: DATABASE_URL not found in .env file!");
    console.error("Make sure the .env file is in the root of the project.");
    process.exit(1);
}

console.log("DATABASE_URL successfully read from .env!");

const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

module.exports = prisma;