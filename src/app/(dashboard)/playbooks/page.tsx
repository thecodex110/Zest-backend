import { PlaybookPicker } from "@/components/playbooks/playbook-picker";
import { Badge } from "@/components/ui/badge";

export default function PlaybooksPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="space-y-2 border-b border-border pb-5">
        <Badge variant="default">Time-to-First-Value &lt; 15 min</Badge>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          1-Click Vertical Playbooks
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
          Install battle-tested sales pipelines, tags, Oct-2026 single-bubble quick replies, and a
          safe Draft Flow tailored to your industry. Flows are never activated automatically.
        </p>
      </div>

      <PlaybookPicker />
    </div>
  );
}
