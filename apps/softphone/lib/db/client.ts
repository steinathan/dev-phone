import postgres from "postgres";
import { requireEnv } from "@/lib/env";

declare global {
  var softphoneSql: postgres.Sql | undefined;
}

export function getSql() {
  if (!globalThis.softphoneSql) {
    globalThis.softphoneSql = postgres(requireEnv("DATABASE_URL"), {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }

  return globalThis.softphoneSql;
}

export type DbRecord = Record<string, unknown>;
