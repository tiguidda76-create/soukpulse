import { getDataset } from "@/lib/storage";
import { DashboardShell } from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const dataset = await getDataset();
  return <DashboardShell initialData={dataset} />;
}
