import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, UserCog, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  specialty: z.string().max(100).optional(),
  schedule: z.string().max(200).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().email().max(255).optional().or(z.literal("")),
});

export default function TrainersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", specialty: "", schedule: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("trainers").select("*").order("name");
    if (error) toast.error(error.message);
    setRows(data ?? []);
    setLoading(false);
  }

  function openNew() { setEditing(null); setForm({ name: "", specialty: "", schedule: "", phone: "", email: "" }); setOpen(true); }
  function openEdit(t: any) { setEditing(t); setForm({ name: t.name, specialty: t.specialty ?? "", schedule: t.schedule ?? "", phone: t.phone ?? "", email: t.email ?? "" }); setOpen(true); }

  async function save() {
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setSaving(true);
    const payload = { ...form, email: form.email || null, specialty: form.specialty || null, schedule: form.schedule || null, phone: form.phone || null };
    const res = editing
      ? await supabase.from("trainers").update(payload).eq("id", editing.id)
      : await supabase.from("trainers").insert(payload);
    setSaving(false);
    if (res.error) return toast.error(res.error.message);
    toast.success("Saved"); setOpen(false); void load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("trainers").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted"); void load();
  }

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Trainers" description="Coaches available at your gym"
        action={<Button variant="hero" onClick={openNew}><Plus className="h-4 w-4" /> Add trainer</Button>} />

      {loading && <div className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></div>}
      {!loading && rows.length === 0 && <Card className="p-10 text-center text-muted-foreground bg-gradient-card border-border/50">No trainers yet.</Card>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rows.map((t) => (
          <Card key={t.id} className="bg-gradient-card border-border/50 hover:border-accent/40 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-12 w-12 rounded-xl bg-accent/15 text-accent flex items-center justify-center"><UserCog className="h-6 w-6" /></div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-lg truncate">{t.name}</h3>
                  <p className="text-xs text-muted-foreground truncate">{t.specialty || "General"}</p>
                </div>
              </div>
              {t.schedule && <p className="text-sm mb-2"><span className="text-muted-foreground">Schedule: </span>{t.schedule}</p>}
              {t.email && <p className="text-xs text-muted-foreground truncate">{t.email}</p>}
              {t.phone && <p className="text-xs text-muted-foreground">{t.phone}</p>}
              <div className="flex gap-2 mt-4">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(t)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="ghost" size="sm"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete {t.name}?</AlertDialogTitle></AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove(t.id)}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display">{editing ? "Edit trainer" : "Add trainer"}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Specialty</Label><Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="Strength, Yoga, HIIT…" /></div>
            <div className="grid gap-2"><Label>Schedule</Label><Input value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} placeholder="Mon–Fri 6am–2pm" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="grid gap-2"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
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
