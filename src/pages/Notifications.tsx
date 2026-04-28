import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlarmClock, Check, CheckCircle2, Loader2, Mail, Phone } from "lucide-react";
import { toast } from "sonner";
import { daysUntil, formatDate } from "@/lib/format";

type Member = any;

export default function Notifications() {
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [acks, setAcks] = useState<Map<string, true>>(new Map());
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"7" | "14" | "30">("7");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const [m, a] = await Promise.all([
      supabase.from("members").select("id, name, email, phone, expiry_date, plan_id, plans(name)").not("expiry_date", "is", null),
      supabase.from("notification_acks").select("member_id, expiry_date"),
    ]);
    if (m.error) toast.error(m.error.message);
    setMembers(m.data ?? []);
    const map = new Map<string, true>();
    (a.data ?? []).forEach((x: any) => map.set(`${x.member_id}|${x.expiry_date}`, true));
    setAcks(map);
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const limit = Number(range);
    return members
      .map((m) => ({ ...m, days: daysUntil(m.expiry_date) }))
      .filter((m) => m.days !== null && m.days >= -3 && m.days <= limit)
      .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
  }, [members, range]);

  const pending = filtered.filter((m) => !acks.has(`${m.id}|${m.expiry_date}`));
  const acknowledged = filtered.filter((m) => acks.has(`${m.id}|${m.expiry_date}`));

  async function acknowledge(m: Member) {
    if (!user) return;
    setBusy(m.id);
    const { error } = await supabase.from("notification_acks").insert({
      member_id: m.id, expiry_date: m.expiry_date, acknowledged_by: user.id,
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Acknowledged");
    void load();
  }

  async function unacknowledge(m: Member) {
    setBusy(m.id);
    const { error } = await supabase.from("notification_acks")
      .delete().eq("member_id", m.id).eq("expiry_date", m.expiry_date);
    setBusy(null);
    if (error) return toast.error(error.message);
    void load();
  }

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title="Expiry notifications" description="Members whose membership is about to end" />

      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <Tabs value={range} onValueChange={(v) => setRange(v as any)}>
          <TabsList>
            <TabsTrigger value="7">Next 7 days</TabsTrigger>
            <TabsTrigger value="14">Next 14 days</TabsTrigger>
            <TabsTrigger value="30">Next 30 days</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex gap-2 text-xs">
          <Badge variant="outline" className="gap-1.5"><AlarmClock className="h-3 w-3" /> {pending.length} pending</Badge>
          <Badge variant="outline" className="gap-1.5"><CheckCircle2 className="h-3 w-3" /> {acknowledged.length} acknowledged</Badge>
        </div>
      </div>

      {loading && <div className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></div>}

      {!loading && (
        <>
          <h2 className="font-display font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">Pending</h2>
          {pending.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground bg-gradient-card border-border/50 mb-8">
              All clear — no pending notifications in this window. 🎉
            </Card>
          ) : (
            <div className="grid gap-3 mb-8">
              {pending.map((m) => (
                <NotifCard key={m.id + m.expiry_date} m={m} busy={busy === m.id}
                  onAck={() => acknowledge(m)} />
              ))}
            </div>
          )}

          {acknowledged.length > 0 && (
            <>
              <h2 className="font-display font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">Acknowledged</h2>
              <div className="grid gap-3 opacity-75">
                {acknowledged.map((m) => (
                  <NotifCard key={m.id + m.expiry_date} m={m} busy={busy === m.id} acknowledged
                    onAck={() => unacknowledge(m)} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function NotifCard({ m, busy, acknowledged, onAck }: { m: any; busy: boolean; acknowledged?: boolean; onAck: () => void }) {
  const d = m.days as number;
  const severity = d < 0 ? "destructive" : d <= 3 ? "destructive" : d <= 7 ? "warning" : "muted";
  const toneClass = severity === "destructive" ? "border-destructive/40" : severity === "warning" ? "border-warning/40" : "border-border/50";
  const label = d < 0 ? `Expired ${Math.abs(d)}d ago` : d === 0 ? "Expires today" : `${d} days left`;

  return (
    <Card className={`p-4 bg-gradient-card ${toneClass} flex flex-col sm:flex-row sm:items-center gap-3`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-display font-semibold">{m.name}</h3>
          {m.plans?.name && <Badge variant="outline">{m.plans.name}</Badge>}
          <Badge variant={severity === "destructive" ? "destructive" : "secondary"}
                 className={severity === "warning" ? "bg-warning/20 text-warning hover:bg-warning/20" : ""}>
            {label}
          </Badge>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1.5 flex-wrap">
          <span>Expires {formatDate(m.expiry_date)}</span>
          {m.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {m.email}</span>}
          {m.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {m.phone}</span>}
        </div>
      </div>
      <Button variant={acknowledged ? "outline" : "hero"} size="sm" onClick={onAck} disabled={busy}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        {acknowledged ? "Unmark" : "Acknowledge"}
      </Button>
    </Card>
  );
}
