import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSql } from "@/lib/db/client";
import { getAppContext } from "@/lib/app-context";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const { user, productName } = await getAppContext();
  const sql = getSql();
  const messages = await sql<
    Array<{ id: string; direction: string; from_number: string; to_number: string; body: string; status: string; created_at: string }>
  >`
    SELECT id, direction, from_number, to_number, body, status, created_at
    FROM messages
    WHERE organization_id = ${user.organizationId}
    ORDER BY created_at DESC
    LIMIT 50
  `;

  return (
    <AppShell user={user} productName={productName}>
      <Card>
        <CardHeader>
          <CardTitle>Messages</CardTitle>
          <CardDescription>Inbound and outbound SMS records persisted from Twilio webhooks.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {messages.map((message) => (
            <div key={message.id} className="rounded-xl border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {message.from_number} to {message.to_number}
                </p>
                <Badge variant={message.direction === "inbound" ? "secondary" : "outline"}>{message.status}</Badge>
              </div>
              <p className="mt-3 text-sm">{message.body}</p>
              <p className="mt-3 text-xs text-muted-foreground">{formatDateTime(message.created_at)}</p>
            </div>
          ))}
          {messages.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
        </CardContent>
      </Card>
    </AppShell>
  );
}
