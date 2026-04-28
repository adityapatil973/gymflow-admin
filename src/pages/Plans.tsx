import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Dumbbell, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { z } from "zod";
import { formatCurrency } from "@/lib/format";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  price: z.number().min(0).max(1_000_000),
  duration_days: z.number().int().min(1).max(3650),
  description: z.string().max(500).optional(),
});

export default function PlansPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  // 🔥 IMPORTANT: price as string
  const [form, setForm] = useState({
    name: "",
    price: "",
    duration_days: 30,
    description: "",
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("plans")
      .select("*")
      .order("price");

    if (error) toast.error(error.message);
    setRows(data ?? []);
    setLoading(false);
  }

  function openNew() {
    setEditing(null);
    setForm({
      name: "",
      price: "",
      duration_days: 30,
      description: "",
    });
    setOpen(true);
  }

  function openEdit(p: any) {
    setEditing(p);
    setForm({
      name: p.name,
      price: String(p.price), // 🔥 convert to string
      duration_days: p.duration_days,
      description: p.description ?? "",
    });
    setOpen(true);
  }

  async function save() {
    const finalData = {
      ...form,
      price: Number(form.price), // 🔥 convert here only
      duration_days: Number(form.duration_days),
    };

    const parsed = schema.safeParse(finalData);
    if (!parsed.success)
      return toast.error(parsed.error.issues[0].message);

    setSaving(true);

    const res = editing
      ? await supabase.from("plans").update(finalData).eq("id", editing.id)
      : await supabase.from("plans").insert(finalData);

    setSaving(false);

    if (res.error) return toast.error(res.error.message);

    toast.success("Saved successfully 🚀");
    setOpen(false);
    void load();
  }

  async function remove(id: string) {
    const { error } = await supabase
      .from("plans")
      .delete()
      .eq("id", id);

    if (error) return toast.error(error.message);

    toast.success("Deleted");
    void load();
  }

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Plans"
        description="Build your membership offerings"
        action={
          <Button variant="hero" onClick={openNew}>
            <Plus className="h-4 w-4" /> Add plan
          </Button>
        }
      />

      {loading && (
        <div className="text-center py-10">
          <Loader2 className="h-5 w-5 animate-spin inline" />
        </div>
      )}

      {!loading && rows.length === 0 && (
        <Card className="p-10 text-center text-muted-foreground">
          No plans yet. Create one.
        </Card>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rows.map((p) => (
          <Card key={p.id}>
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <Dumbbell className="h-5 w-5" />
                <div>
                  <h3 className="font-bold">{p.name}</h3>
                  <p className="text-sm">{p.duration_days} days</p>
                </div>
              </div>

              <div className="text-2xl font-bold mb-3">
                {formatCurrency(Number(p.price))}
              </div>

              {p.description && (
                <p className="text-sm mb-4">{p.description}</p>
              )}

              <div className="flex gap-2">
                <Button onClick={() => openEdit(p)}>
                  <Pencil className="h-4 w-4" />
                </Button>

                <Button
                  variant="destructive"
                  onClick={() => remove(p.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit plan" : "New plan"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4">
            <div>
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* 🔥 FIXED PRICE */}
              <div>
                <Label>Price</Label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={form.price}
                  onChange={(e) =>
                    setForm({ ...form, price: e.target.value })
                  }
                />
              </div>

              <div>
                <Label>Duration</Label>
                <Input
                  type="number"
                  value={form.duration_days}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      duration_days: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({
                    ...form,
                    description: e.target.value,
                  })
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Cancel</Button>

            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}