import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <TerminalLoader
        message="Loading admin portal..."
        title="Admin"
        size="md"
      />
    </div>
  );
}
