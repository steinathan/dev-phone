import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppContext } from "@/lib/app-context";
import { getSql } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const { user, productName } = await getAppContext();
  const sql = getSql();
  const contacts = await sql<Array<{ id: string; name: string; phone_number: string; email: string | null }>>`
    SELECT id, name, phone_number, email
    FROM contacts
    WHERE organization_id = ${user.organizationId}
    ORDER BY name ASC
    LIMIT 100
  `;

  return (
    <AppShell user={user} productName={productName}>
      <Card>
        <CardHeader>
          <CardTitle>Contacts</CardTitle>
          <CardDescription>Shared customer address book for agents.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {contacts.map((contact) => (
            <div key={contact.id} className="rounded-xl border bg-background p-4">
              <p className="font-medium">{contact.name}</p>
              <p className="text-sm text-muted-foreground">{contact.phone_number}</p>
              {contact.email && <p className="text-sm text-muted-foreground">{contact.email}</p>}
            </div>
          ))}
          {contacts.length === 0 && <p className="text-sm text-muted-foreground">No contacts yet.</p>}
        </CardContent>
      </Card>
    </AppShell>
  );
}
