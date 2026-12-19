import Nav from "@/components/Nav";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { logout } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getSettings();
  return (
    <div className="min-h-screen">
      <Nav shopName={settings.shopName} userName={user.name} isAdmin={user.role === "ADMIN"} logout={logout} />
      <main className="pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-64 print:p-0">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
