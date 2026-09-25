import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function DashboardLoading() {
  return (
    <div className="flex-1 flex items-center justify-center p-8 min-h-[60vh]">
      <TerminalLoader
        message="Loading dashboard..."
        title="Dashboard"
        size="md"
      />
    </div>
  );
}
