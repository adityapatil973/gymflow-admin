import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Download, Trash2, Loader2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { z } from "zod";
import { formatCurrency, formatDate } from "@/lib/format";
import { downloadReceipt } from "@/lib/receipt";

const schema = z.object({
  member_id: z.string().uuid(),
  amount: z.number().min(0).max(1_000_000),
  payment_date: z.string().min(1),
  status: z.enum(["paid", "pending", "failed"]),
  note: z.string().max(500).optional(),
});

export default function PaymentsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending" | "failed">("all");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    member_id: "", amount: 0,
    payment_date: new Date().toISOString().slice(0, 10),
    status: "paid" as "paid" | "pending" | "failed", note: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const [p, m] = await Promise.all([
      supabase.from("payments").select("*, members(name, email, plans(name))").order("payment_date", { ascending: false }),
      supabase.from("members").select("id, name").order("name"),
    ]);
    if (p.error) toast.error(p.error.message);
    setRows(p.data ?? []); setMembers(m.data ?? []);
    setLoading(false);
  }

  const filtered = useMemo(() => statusFilter === "all" ? rows : rows.filter((r) => r.status === statusFilter), [rows, statusFilter]);
  const totalPaid = useMemo(() => rows.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.amount), 0), [rows]);
  const pending = useMemo(() => rows.filter((r) => r.status === "pending").reduce((s, r) => s + Number(r.amount), 0), [rows]);

  async function save() {
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setSaving(true);
    const { error } = await supabase.from("payments").insert({ ...form, note: form.note || null });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Payment recorded"); setOpen(false);
    setForm({ member_id: "", amount: 0, payment_date: new Date().toISOString().slice(0, 10), status: "paid", note: "" });
    void load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("payments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted"); void load();
  }

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Payments" description="Record payments and generate PDF receipts"
        action={<Button variant="hero" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Record payment</Button>} />

      <div className="grid sm:grid-cols-3 gap-4 mb-4">
        <Card className="p-5 bg-gradient-card border-border/50">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Total paid</div>
          <div className="font-display font-bold text-3xl font-mono-stat mt-1 text-primary">{formatCurrency(totalPaid)}</div>
        </Card>
        <Card className="p-5 bg-gradient-card border-border/50">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Pending</div>
          <div className="font-display font-bold text-3xl font-mono-stat mt-1 text-warning">{formatCurrency(pending)}</div>
        </Card>
        <Card className="p-5 bg-gradient-card border-border/50">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Transactions</div>
          <div className="font-display font-bold text-3xl font-mono-stat mt-1">{rows.length}</div>
        </Card>
      </div>

      <Card className="p-4 mb-4 bg-gradient-card border-border/50">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <SelectTrigger className="sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      <Card className="bg-gradient-card border-border/50 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={6} className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>}
              {!loading && filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">No payments</TableCell></TableRow>}
              {filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatDate(r.payment_date)}</TableCell>
                  <TableCell className="font-medium">{r.members?.name ?? "—"}</TableCell>
                  <TableCell>{r.members?.plans?.name ?? "—"}</TableCell>
                  <TableCell className="font-mono-stat">{formatCurrency(Number(r.amount))}</TableCell>
                  <TableCell>
                    <Badge variant={r.status === "paid" ? "default" : r.status === "pending" ? "secondary" : "destructive"}
                           className={r.status === "paid" ? "bg-primary/20 text-primary hover:bg-primary/20" : ""}>
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Download receipt"
                      onClick={() => downloadReceipt({
                        receiptId: r.id, memberName: r.members?.name ?? "Member",
                        memberEmail: r.members?.email, planName: r.members?.plans?.name,
                        amount: Number(r.amount), paymentDate: r.payment_date, status: r.status,
                      })}>
                      <Download className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader><AlertDialogTitle>Delete payment?</AlertDialogTitle></AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => remove(r.id)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display">Record payment</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2"><Label>Member *</Label>
              <Select value={form.member_id} onValueChange={(v) => setForm({ ...form, member_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2"><Label>Amount</Label><Input type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></div>
              <div className="grid gap-2"><Label>Date</Label><Input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></div>
            </div>
            <div className="grid gap-2"><Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label>Note</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="hero" onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
