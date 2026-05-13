import Link from "next/link";
import { Activity, Contact, MessageSquareText, PhoneCall, Settings } from "lucide-react";
import type { AuthUser } from "@/lib/auth/session";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const navItems = [
  { href: "/dashboard", label: "Dialer", icon: PhoneCall },
  { href: "/messages", label: "Messages", icon: MessageSquareText },
  { href: "/calls", label: "Call logs", icon: Activity },
  { href: "/contacts", label: "Contacts", icon: Contact },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  productName,
  children,
}: {
  user: AuthUser;
  productName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen p-3 md:p-6">
      <div className="mx-auto grid max-w-7xl gap-4 lg:grid-cols-[18rem_1fr]">
        <aside className="rounded-2xl border bg-card/90 p-4 shadow-xl backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <PhoneCall />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight">{productName}</p>
              <p className="text-xs text-muted-foreground">White-label softphone</p>
            </div>
          </div>

          <Separator className="my-5" />

          <nav className="flex flex-col gap-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <item.icon />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-8 rounded-xl border bg-background/80 p-3">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Badge className="mt-3" variant="secondary">
              {user.role}
            </Badge>
          </div>
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
