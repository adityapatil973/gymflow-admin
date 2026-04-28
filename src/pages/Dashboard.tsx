import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, UserCheck, DollarSign, AlarmClock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { formatCurrency, formatDate, daysUntil } from "@/lib/format";
import { format } from "date-fns";

export default function Dashboard() {
  const [stats, setStats] = useState({ total: 0, active: 0, revenue: 0, expiring: 0 });
  const [revenueSeries, setRevenueSeries] = useState<{ month: string; amount: number }[]>([]);
  const [growth, setGrowth] = useState<{ month: string; members: number }[]>([]);
  const [planDist, setPlanDist] = useState<{ name: string; count: number }[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "members" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  async function load() {
    const [{ count: total }, { count: active }, paymentsRes, membersRes, plansRes] = await Promise.all([
      supabase.from("members").select("*", { count: "exact", head: true }),
      supabase.from("members").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("payments").select("amount, payment_date, status").eq("status", "paid"),
      supabase.from("members").select("id, name, email, expiry_date, join_date, plan_id, plans(name)"),
      supabase.from("plans").select("id, name"),
    ]);

    const totalRev = (paymentsRes.data ?? []).reduce((s, p) => s + Number(p.amount), 0);

    // Expiring next 7 days
    const today = new Date();
    const exp = (membersRes.data ?? []).filter((m: any) => {
      if (!m.expiry_date) return false;
      const d = daysUntil(m.expiry_date);
      return d !== null && d >= 0 && d <= 7;
    }).sort((a: any, b: any) => (a.expiry_date > b.expiry_date ? 1 : -1));

    setStats({ total: total ?? 0, active: active ?? 0, revenue: totalRev, expiring: exp.length });
    setExpiring(exp.slice(0, 6));

    // Monthly revenue (last 6 months)
    const byMonth = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
      byMonth.set(format(d, "MMM"), 0);
    }
    (paymentsRes.data ?? []).forEach((p: any) => {
      const m = format(new Date(p.payment_date), "MMM");
      if (byMonth.has(m)) byMonth.set(m, (byMonth.get(m) ?? 0) + Number(p.amount));
    });
    setRevenueSeries(Array.from(byMonth, ([month, amount]) => ({ month, amount })));

    // Member growth
    const growthMap = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
      growthMap.set(format(d, "MMM"), 0);
    }
    (membersRes.data ?? []).forEach((m: any) => {
      const key = format(new Date(m.join_date), "MMM");
      if (growthMap.has(key)) growthMap.set(key, (growthMap.get(key) ?? 0) + 1);
    });
    // cumulative
    let running = 0;
    setGrowth(Array.from(growthMap, ([month, count]) => { running += count; return { month, members: running }; }));

    // Plan distribution
    const planMap = new Map<string, number>();
    (plansRes.data ?? []).forEach((p: any) => planMap.set(p.name, 0));
    (membersRes.data ?? []).forEach((m: any) => {
      const name = m.plans?.name ?? "No plan";
      planMap.set(name, (planMap.get(name) ?? 0) + 1);
    });
    setPlanDist(Array.from(planMap, ([name, count]) => ({ name, count })));
  }

  const pieColors = ["hsl(84 81% 54%)", "hsl(160 84% 45%)", "hsl(38 95% 55%)", "hsl(200 80% 55%)", "hsl(280 70% 60%)"];

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Dashboard" description="Pulse of your gym at a glance" action={
        <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground px-3 py-1.5 rounded-full bg-card border border-border/50">
          <span className="h-2 w-2 rounded-full bg-primary animate-pulse-glow" /> Live
        </span>
      } />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total members" value={stats.total} icon={Users} tone="primary" />
        <StatCard label="Active" value={stats.active} icon={UserCheck} tone="accent" />
        <StatCard label="Total revenue" value={formatCurrency(stats.revenue)} icon={DollarSign} tone="primary" />
        <StatCard label="Expiring ≤7d" value={stats.expiring} icon={AlarmClock} tone="warning" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <Card className="lg:col-span-2 bg-gradient-card border-border/50">
          <CardHeader><CardTitle className="font-display">Monthly revenue</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border/50">
          <CardHeader><CardTitle className="font-display">Plan distribution</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={planDist} dataKey="count" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={4}>
                  {planDist.map((_, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 bg-gradient-card border-border/50">
          <CardHeader><CardTitle className="font-display">Member growth</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growth}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Line type="monotone" dataKey="members" stroke="hsl(var(--accent))" strokeWidth={3} dot={{ fill: "hsl(var(--accent))" }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border/50">
          <CardHeader><CardTitle className="font-display">Expiring soon</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {expiring.length === 0 && <p className="text-sm text-muted-foreground">No expirations in the next 7 days.</p>}
            {expiring.map((m: any) => {
              const d = daysUntil(m.expiry_date);
              return (
                <div key={m.id} className="flex items-center justify-between gap-2 p-3 rounded-lg bg-background/40 border border-border/40">
                  <div className="min-w-0">
                    <div className="font-medium text-sm truncate">{m.name}</div>
                    <div className="text-xs text-muted-foreground">{formatDate(m.expiry_date)}</div>
                  </div>
                  <Badge variant={d !== null && d <= 2 ? "destructive" : "secondary"}>
                    {d === 0 ? "today" : `${d}d`}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
