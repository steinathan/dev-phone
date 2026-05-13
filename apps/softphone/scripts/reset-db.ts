import { getSql } from "../lib/db/client";

async function main() {
  const sql = getSql();
  await sql.unsafe(`
    DROP TABLE IF EXISTS webhook_events;
    DROP TABLE IF EXISTS branding_settings;
    DROP TABLE IF EXISTS softphone_settings;
    DROP TABLE IF EXISTS call_logs;
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS conversations;
    DROP TABLE IF EXISTS contacts;
    DROP TABLE IF EXISTS phone_numbers;
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS organizations;
  `);
  await sql.end();
  console.log("database reset");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
