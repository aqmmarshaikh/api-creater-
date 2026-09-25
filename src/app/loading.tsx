import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function Loading() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <TerminalLoader
        message="Loading platform..."
        title="TechyBoy"
        size="lg"
      />
    </div>
  );
}
