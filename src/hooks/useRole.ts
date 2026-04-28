import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

type Role = "admin" | "staff";

export function useRole() {
  const { user, loading: authLoading } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setRoles([]); setLoading(false); return; }
    (async () => {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      setRoles((data ?? []).map((r: any) => r.role));
      setLoading(false);
    })();
  }, [user, authLoading]);

  return { roles, isAdmin: roles.includes("admin"), isStaff: roles.includes("staff") || roles.includes("admin"), loading };
}
