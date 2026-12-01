import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getActiveBatchId, getBatchOptions } from "@/lib/batch";
import { Sidebar, Header } from "@/components/layout/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  // Resolved once here so the header and every page below agree on which
  // cohort is being shown.
  const [batchOptions, activeBatchId] = await Promise.all([
    getBatchOptions(),
    getActiveBatchId(),
  ]);
  const batchLabel = batchOptions.find((b) => b.id === activeBatchId)?.name ?? null;

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--page)]">
      <Sidebar user={session} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          user={session}
          batchOptions={batchOptions}
          activeBatchId={activeBatchId}
          batchLabel={batchLabel}
        />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
