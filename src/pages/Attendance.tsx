import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CalendarCheck, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AttendancePage() {
  const [rows, setRows] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [memberId, setMemberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const [a, m] = await Promise.all([
      supabase.from("attendance").select("*, members(name)").order("check_in", { ascending: false }).limit(200),
      supabase.from("members").select("id, name").eq("status", "active").order("name"),
    ]);
    if (a.error) toast.error(a.error.message);
    setRows(a.data ?? []); setMembers(m.data ?? []);
    setLoading(false);
  }

  async function checkIn() {
    if (!memberId) return toast.error("Select a member");
    setSaving(true);
    const { error } = await supabase.from("attendance").insert({ member_id: memberId });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Checked in");
    setMemberId("");
    void load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("attendance").delete().eq("id", id);
    if (error) return toast.error(error.message);
    void load();
  }

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title="Attendance" description="Track member check-ins" />

      <Card className="p-5 mb-4 bg-gradient-card border-border/50">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1 min-w-0">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Member</label>
            <Select value={memberId} onValueChange={setMemberId}>
              <SelectTrigger><SelectValue placeholder="Select active member…" /></SelectTrigger>
              <SelectContent>
                {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="hero" size="lg" onClick={checkIn} disabled={saving || !memberId}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4" />} Check in
          </Button>
        </div>
      </Card>

      <Card className="bg-gradient-card border-border/50 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={3} className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>}
              {!loading && rows.length === 0 && <TableRow><TableCell colSpan={3} className="text-center py-10 text-muted-foreground">No check-ins yet</TableCell></TableRow>}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.members?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground font-mono-stat text-sm">{format(new Date(r.check_in), "MMM d, yyyy · HH:mm")}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
