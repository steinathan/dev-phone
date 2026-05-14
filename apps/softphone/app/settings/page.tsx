import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OperationalNumberCard } from "@/components/softphone/operational-number-card";
import { getAppContext } from "@/lib/app-context";
import { getSql } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { user, productName } = await getAppContext();
  const sql = getSql();
  const [settings] = await sql<
    Array<{ product_name: string; logo_url: string | null; primary_color: string; ringtone_name: string; ringtone_volume: string }>
  >`
    SELECT branding_settings.product_name, branding_settings.logo_url, branding_settings.primary_color,
      softphone_settings.ringtone_name, softphone_settings.ringtone_volume
    FROM branding_settings
    JOIN softphone_settings ON softphone_settings.organization_id = branding_settings.organization_id
    WHERE branding_settings.organization_id = ${user.organizationId}
    LIMIT 1
  `;
  const phoneNumbers = await sql<
    Array<{ sid: string; phoneNumber: string; friendlyName: string | null; isActive: boolean }>
  >`
    SELECT twilio_sid AS sid, phone_number AS "phoneNumber", friendly_name AS "friendlyName", is_active AS "isActive"
    FROM phone_numbers
    WHERE organization_id = ${user.organizationId}
    ORDER BY is_active DESC, phone_number ASC
  `;

  return (
    <AppShell user={user} productName={productName}>
      <div className="grid gap-4 xl:grid-cols-2">
        <OperationalNumberCard initialPhoneNumbers={phoneNumbers} />

        <Card>
          <CardHeader>
            <CardTitle>White-label brand</CardTitle>
            <CardDescription>Database-backed branding defaults for this deployment.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Product name</Label>
              <Input readOnly value={settings?.product_name ?? productName} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Logo URL</Label>
              <Input readOnly value={settings?.logo_url ?? ""} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Primary color token</Label>
              <Input readOnly value={settings?.primary_color ?? ""} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ringtone</CardTitle>
            <CardDescription>Per-organization defaults; user-level overrides can layer on this.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Ringtone</Label>
              <Input readOnly value={settings?.ringtone_name ?? "classic"} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Volume</Label>
              <Input readOnly value={settings?.ringtone_volume ?? "0.70"} />
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
