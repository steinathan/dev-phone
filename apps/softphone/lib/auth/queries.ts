import { getSql } from "@/lib/db/client";

export async function findUserForLogin(email: string) {
  const sql = getSql();
  const [user] = await sql<
    Array<{
      id: string;
      email: string;
      password_hash: string;
    }>
  >`
    SELECT id, email, password_hash
    FROM users
    WHERE lower(email) = lower(${email})
    LIMIT 1
  `;

  return user ?? null;
}
