import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  tone?: "primary" | "accent" | "warning" | "muted";
}

const tones = {
  primary: "text-primary bg-primary/10",
  accent: "text-accent bg-accent/10",
  warning: "text-warning bg-warning/10",
  muted: "text-muted-foreground bg-muted",
};

export function StatCard({ label, value, icon: Icon, trend, tone = "primary" }: StatCardProps) {
  return (
    <Card className="bg-gradient-card border-border/50 shadow-card-subtle overflow-hidden relative group hover:border-primary/30 transition-colors">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
            <p className="font-display font-bold text-3xl mt-2 font-mono-stat truncate">{value}</p>
            {trend && <p className="text-xs text-muted-foreground mt-1">{trend}</p>}
          </div>
          <div className={cn("h-11 w-11 rounded-xl flex items-center justify-center shrink-0", tones[tone])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
