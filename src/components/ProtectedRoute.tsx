import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Dumbbell } from "lucide-react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Dumbbell className="h-10 w-10 text-primary animate-pulse-glow rounded-full" />
          <p className="text-muted-foreground font-display">Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}
