import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppContext } from "@/lib/app-context";
import { getSql } from "@/lib/db/client";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CallsPage() {
  const { user, productName } = await getAppContext();
  const sql = getSql();
  const calls = await sql<
    Array<{ id: string; direction: string; from_number: string; to_number: string; status: string; started_at: string; duration_seconds: number | null }>
  >`
    SELECT id, direction, from_number, to_number, status, started_at, duration_seconds
    FROM call_logs
    WHERE organization_id = ${user.organizationId}
    ORDER BY started_at DESC
    LIMIT 50
  `;

  return (
    <AppShell user={user} productName={productName}>
      <Card>
        <CardHeader>
          <CardTitle>Call logs</CardTitle>
          <CardDescription>Realtime call status updates captured from Twilio callbacks.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {calls.map((call) => (
            <div key={call.id} className="rounded-xl border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {call.from_number} to {call.to_number}
                </p>
                <Badge variant={call.status === "completed" ? "secondary" : "outline"}>{call.status}</Badge>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {call.direction} - {formatDateTime(call.started_at)} - {call.duration_seconds ?? 0}s
              </p>
            </div>
          ))}
          {calls.length === 0 && <p className="text-sm text-muted-foreground">No calls yet.</p>}
        </CardContent>
      </Card>
    </AppShell>
  );
}
