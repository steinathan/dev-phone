import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { getSql } from "../lib/db/client";

const migrationsDir = path.join(process.cwd(), "db", "migrations");

async function main() {
  const sql = getSql();
  const files = (await fs.readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    const source = await fs.readFile(path.join(migrationsDir, file), "utf8");
    await sql.unsafe(source);
    console.log(`applied ${file}`);
  }

  const orgName = process.env.WHITE_LABEL_NAME || "SignalDesk";
  const adminEmail = process.env.ADMIN_EMAIL || "admin@example.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "password123456";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const [org] = await sql<{ id: string }[]>`
    INSERT INTO organizations (name, slug)
    VALUES (${orgName}, 'default')
    ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `;

  await sql`
    INSERT INTO users (organization_id, email, name, password_hash, role)
    VALUES (${org.id}, ${adminEmail}, 'Admin', ${passwordHash}, 'owner')
    ON CONFLICT (email) DO NOTHING
  `;

  await sql`
    INSERT INTO softphone_settings (organization_id)
    VALUES (${org.id})
    ON CONFLICT (organization_id) DO NOTHING
  `;

  await sql`
    INSERT INTO branding_settings (organization_id, product_name, logo_url, primary_color)
    VALUES (
      ${org.id},
      ${orgName},
      ${process.env.WHITE_LABEL_LOGO_URL || null},
      ${process.env.WHITE_LABEL_PRIMARY_COLOR || "222.2 47.4% 11.2%"}
    )
    ON CONFLICT (organization_id) DO UPDATE SET
      product_name = EXCLUDED.product_name,
      logo_url = EXCLUDED.logo_url,
      primary_color = EXCLUDED.primary_color
  `;

  await sql.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
