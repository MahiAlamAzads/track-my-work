import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { RecentSessions } from "@/components/dashboard/recent-sessions";
import { StatGrid } from "@/components/dashboard/stat-grid";
import { TimerCard } from "@/components/timer/timer-card";

export default function HomePage() {
  return (
    <AppShell>
      <PageHeader title="Make this session count" description="Use an open stopwatch or set a focused countdown that saves automatically at zero." />
      <div className="space-y-5">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
          <TimerCard />
          <div className="space-y-5">
            <StatGrid />
            <RecentSessions />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
