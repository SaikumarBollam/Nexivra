import fs from "fs";
import path from "path";
import { getSql } from "@/lib/db/client";
import { logger } from "@/lib/observability/logger";

function loadLocalEnvIfNeeded(): void {
  if (process.env.DATABASE_URL) return;
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key] && value) {
        process.env[key] = value;
      }
    }
    if (process.env.DATABASE_URL) break;
  }
}

loadLocalEnvIfNeeded();

function splitSqlStatements(sqlContent: string): string[] {
  const withoutComments = sqlContent
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  return withoutComments
    .split(";")
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

async function runMigrations(): Promise<void> {
  const sql = getSql();
  const migrationsDir = path.resolve(process.cwd(), "lib/db/migrations");

  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const appliedRows = (await sql`SELECT version FROM schema_migrations`) as Array<{
    version: string;
  }>;
  const appliedVersions = new Set(appliedRows.map((row) => row.version));

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (appliedVersions.has(file)) {
      logger.info("Skipping already applied migration", { version: file });
      continue;
    }

    const content = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const statements = splitSqlStatements(content);

    logger.info("Applying database migration", {
      version: file,
      statementCount: statements.length,
    });

    for (const statement of statements) {
      await sql.query(statement);
    }

    await sql`INSERT INTO schema_migrations (version) VALUES (${file})`;
    logger.info("Applied database migration", { version: file });
  }

  logger.info("All database migrations complete");
}

runMigrations().catch((error) => {
  logger.error("Migration runner failed", { error });
  process.exit(1);
});
