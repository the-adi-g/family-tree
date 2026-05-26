import { TopBar } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireSession } from "@/lib/auth/roles";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const isAdmin = session.user.role === "admin";

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopBar userEmail={session.user.email ?? null} />
      <div className="flex-1 max-w-[1180px] w-full mx-auto px-6 flex gap-8">
        <Sidebar isAdmin={isAdmin} />
        <main className="flex-1 py-10 page-fade">{children}</main>
      </div>
      <footer className="border-t border-rule mt-12">
        <div className="max-w-[1180px] mx-auto px-6 py-5 flex items-center justify-between text-[12px] text-foreground-faint">
          <span className="tabular">A private family archive</span>
          <span>
            Issues or need access?{" "}
            <a
              href="mailto:owner@example.com"
              className="text-accent hover:text-accent-hover"
            >
              owner@example.com
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
