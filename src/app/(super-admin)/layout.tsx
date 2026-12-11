import { Sidebar } from "@/components/Sidebar";
import { requireSuperAdminSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export default async function SuperAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireSuperAdminSession();

  return (
    <>
      <Sidebar user={user} />
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {children}
        </main>
      </div>
    </>
  );
}
