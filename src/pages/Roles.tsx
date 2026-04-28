import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Shield, ShieldOff, UserCog, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

type Row = {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  roles: ("admin" | "staff")[];
};

export default function Roles() {
  const { isAdmin, loading: roleLoading } = useRole();
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin]);

  async function load() {
    setLoading(true);
    const [p, r] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, created_at").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (p.error) toast.error(p.error.message);
    const rolesByUser = new Map<string, ("admin" | "staff")[]>();
    (r.data ?? []).forEach((x: any) => {
      const arr = rolesByUser.get(x.user_id) ?? [];
      arr.push(x.role);
      rolesByUser.set(x.user_id, arr);
    });
    setRows((p.data ?? []).map((u: any) => ({ ...u, roles: rolesByUser.get(u.id) ?? [] })));
    setLoading(false);
  }

  async function toggleRole(userId: string, role: "admin" | "staff", has: boolean) {
    if (userId === user?.id && role === "admin" && has) {
      return toast.error("You can't remove your own admin role");
    }
    setBusy(`${userId}:${role}`);
    const res = has
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    setBusy(null);
    if (res.error) return toast.error(res.error.message);
    toast.success(has ? `Removed ${role}` : `Granted ${role}`);
    void load();
  }

  if (roleLoading) return <div className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></div>;

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto">
        <Card className="p-10 text-center bg-gradient-card border-border/50">
          <Lock className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <h2 className="font-display font-bold text-xl">Admins only</h2>
          <p className="text-muted-foreground text-sm mt-1">This section is restricted to administrators.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Role management" description="Grant or revoke admin and staff access" />

      <Card className="bg-gradient-card border-border/50 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead className="text-right">Manage</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={5} className="text-center py-10"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>}
              {!loading && rows.map((u) => {
                const hasAdmin = u.roles.includes("admin");
                const hasStaff = u.roles.includes("staff");
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-primary/15 text-primary flex items-center justify-center"><UserCog className="h-4 w-4" /></div>
                        <div>
                          <div className="font-medium">{u.full_name || "—"}</div>
                          {u.id === user?.id && <div className="text-[10px] uppercase tracking-wider text-primary">You</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{u.email ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1.5 flex-wrap">
                        {hasAdmin && <Badge className="bg-primary/20 text-primary hover:bg-primary/20">admin</Badge>}
                        {hasStaff && <Badge variant="secondary">staff</Badge>}
                        {!hasAdmin && !hasStaff && <Badge variant="outline">no access</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button variant={hasAdmin ? "outline" : "default"} size="sm" disabled={busy === `${u.id}:admin`}
                          onClick={() => toggleRole(u.id, "admin", hasAdmin)}>
                          {busy === `${u.id}:admin` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : hasAdmin ? <ShieldOff className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
                          {hasAdmin ? "Revoke admin" : "Make admin"}
                        </Button>
                        <Button variant={hasStaff ? "outline" : "secondary"} size="sm" disabled={busy === `${u.id}:staff`}
                          onClick={() => toggleRole(u.id, "staff", hasStaff)}>
                          {busy === `${u.id}:staff` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : hasStaff ? "Revoke staff" : "Make staff"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
