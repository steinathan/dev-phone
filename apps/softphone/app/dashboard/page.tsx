import { AppShell } from "@/components/layout/app-shell";
import { SoftphoneClient } from "@/components/softphone/softphone-client";
import { getAppContext } from "@/lib/app-context";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user, productName } = await getAppContext();

  return (
    <AppShell user={user} productName={productName}>
      <div className="flex flex-col gap-4">
        <header className="rounded-2xl border bg-card/90 p-5 shadow-xl backdrop-blur">
          <p className="text-sm font-medium text-muted-foreground">Command center</p>
          <h1 className="text-3xl font-semibold tracking-tight">Calls, messages, and realtime support in one desk.</h1>
        </header>
        <SoftphoneClient />
      </div>
    </AppShell>
  );
}
