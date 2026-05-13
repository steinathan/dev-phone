import { redirect } from "next/navigation";
import { getSql } from "@/lib/db/client";
import { getEnv } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";

export async function getAppContext() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const sql = getSql();
  const [branding] = await sql<Array<{ product_name: string; logo_url: string | null; primary_color: string }>>`
    SELECT product_name, logo_url, primary_color
    FROM branding_settings
    WHERE organization_id = ${user.organizationId}
    LIMIT 1
  `;

  return {
    user,
    productName: branding?.product_name || getEnv().WHITE_LABEL_NAME,
  };
}
