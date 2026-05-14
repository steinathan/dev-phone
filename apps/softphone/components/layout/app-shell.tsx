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
    <div className="min-h-screen px-3 py-3 md:px-5 md:py-5">
      <div className="mx-auto grid max-w-[92rem] gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside className="rounded-[1.75rem] border border-white/70 bg-card/72 p-3 shadow-[0_20px_70px_hsl(var(--foreground)/0.08)] backdrop-blur-xl lg:sticky lg:top-5 lg:flex lg:h-[calc(100vh-2.5rem)] lg:flex-col">
          <div className="flex items-center gap-3 rounded-2xl bg-foreground p-3 text-primary-foreground">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/12">
              <PhoneCall />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight">{productName}</p>
              <p className="text-xs text-primary-foreground/58">White-label softphone</p>
            </div>
          </div>

          <Separator className="my-3 lg:my-5" />

          <nav className="grid grid-cols-5 gap-1 lg:flex lg:flex-col lg:gap-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center text-[0.68rem] font-medium text-muted-foreground transition hover:bg-secondary/80 hover:text-foreground lg:min-h-0 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left lg:text-sm"
              >
                <item.icon />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3 hidden rounded-2xl border border-border/70 bg-background/72 p-3 sm:block lg:mt-auto">
            <div className="flex items-center gap-3">
              <Avatar className="size-10">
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

        <main className="min-w-0 pb-8">{children}</main>
      </div>
    </div>
  );
}
