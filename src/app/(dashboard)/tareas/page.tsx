import Link from "next/link";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { DashboardTasks } from "@/modules/dashboard-tasks/presentation/dashboard-tasks.client";

export default function TasksPage() {
  return (
    <div>
      <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, marginBottom: 12 }}>
        <ArrowLeftOutlined aria-hidden="true" /> Volver al dashboard
      </Link>
      <DashboardTasks />
    </div>
  );
}
