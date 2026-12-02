import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Bell, Check, CheckCheck, Package, ShoppingCart,
  AlertTriangle, Trash2, RefreshCw, Filter, Circle,
  BellOff, Info, Star, Users, Mail, Shield, Loader2, X,
} from "lucide-react";

/* ─── type config ─── */
const TYPE_CONFIG: Record<string, {
  icon: React.ElementType;
  color: string;
  bg: string;
  label: string;
}> = {
  new_order: { icon: ShoppingCart, color: "text-info", bg: "bg-info/10", label: "New Order" },
  low_stock: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10", label: "Low Stock" },
  out_of_stock: { icon: Package, color: "text-destructive", bg: "bg-destructive/10", label: "Out of Stock" },
  payment_received: { icon: Check, color: "text-primary", bg: "bg-primary/10", label: "Payment" },
  order_ready: { icon: Star, color: "text-accent", bg: "bg-accent/10", label: "Order Ready" },
  order_updated: { icon: Info, color: "text-muted-foreground", bg: "bg-muted/50", label: "Order Update" },
  new_application: { icon: Users, color: "text-info", bg: "bg-info/10", label: "Application" },
  new_message: { icon: Mail, color: "text-info", bg: "bg-info/10", label: "Message" },
  access_request: { icon: Shield, color: "text-accent", bg: "bg-accent/10", label: "Access Request" },
  access_denied: { icon: X, color: "text-destructive", bg: "bg-destructive/10", label: "Access Denied" },
};

const DEFAULT_CONFIG = { icon: Bell, color: "text-muted-foreground", bg: "bg-muted/50", label: "Alert" };

type FilterTab = "all" | "unread" | "orders" | "stock" | "other";

const formatTime = (iso: string) => {
  const date = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/* ══════════════════════════════════════════════════════════════════ */
const AdminNotifications = () => {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [denyingId, setDenyingId] = useState<string | null>(null);

  /* ─── Query ─── */
  const { data: notifications = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000, // auto-refresh every 30s
  });

  /* ─── Mark single read ─── */
  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("admin_notifications").update({ is_read: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-notifications"] }),
  });

  /* ─── Mark all read ─── */
  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("admin_notifications").update({ is_read: true }).eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      toast({ title: "All notifications marked as read ✓" });
    },
  });

  /* ─── Mark selected read ─── */
  const markSelectedRead = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("admin_notifications").update({ is_read: true }).in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      setSelected(new Set());
      toast({ title: `${selected.size} notifications marked as read ✓` });
    },
  });

  /* ─── Delete selected ─── */
  const deleteSelected = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("admin_notifications").delete().in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      setSelected(new Set());
      toast({ title: "Notifications deleted" });
    },
  });

  /* ─── Deny access request ─── */
  const handleDeny = async (notification: typeof notifications[0]) => {
    const meta = notification.metadata as any;
    const requesterId = meta?.requester_id;
    const requesterEmail = meta?.requester_email || "An admin";

    setDenyingId(notification.id);
    try {
      // Mark notification as read
      const { error: readError } = await supabase.from("admin_notifications").update({ is_read: true }).eq("id", notification.id);
      if (readError) throw readError;

      // Send a notification back to the requester (visible in order_notifications or admin_notifications)
      if (requesterId) {
        const { error: insertError } = await supabase.from("admin_notifications").insert({
          type: "access_denied",
          title: "Access Request Denied",
          message: `Your access request has been reviewed and denied. Please contact the Super Admin for more information.`,
          metadata: { target_user_id: requesterId },
        });
        if (insertError) throw insertError;
      }

      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["admin-unread-notifications"] });
      toast({ title: "Request denied", description: `${requesterEmail}'s request was denied.` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setDenyingId(null);
  };


  /* ─── Approve access request ─── */
  const handleApprove = async (notification: typeof notifications[0]) => {
    const meta = notification.metadata as any;
    const requesterId = meta?.requester_id;
    const modules = meta?.requested_modules as string[];
    if (!requesterId || !modules?.length) return;

    setApprovingId(notification.id);
    try {
      // Fetch all permissions to map names → ids
      const { data: allPerms } = await supabase.from("permissions").select("id, name");
      if (!allPerms) throw new Error("Failed to load permissions");

      const permMap = new Map(allPerms.map(p => [p.name, p.id]));

      // Upsert granted permissions for the requester
      const rows = modules
        .filter(name => permMap.has(name))
        .map(name => ({
          user_id: requesterId,
          permission_id: permMap.get(name)!,
          granted: true,
        }));

      if (rows.length === 0) throw new Error("No valid permissions found");

      for (const row of rows) {
        // Check if permission already exists
        const { data: existing, error: lookupError } = await supabase
          .from("user_permissions")
          .select("id")
          .eq("user_id", row.user_id)
          .eq("permission_id", row.permission_id)
          .maybeSingle();
        if (lookupError) throw lookupError;

        if (existing) {
          const { error: updateError } = await supabase
            .from("user_permissions")
            .update({ granted: true })
            .eq("id", existing.id);
          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase.from("user_permissions").insert(row);
          if (insertError) throw insertError;
        }
      }

      // Mark notification as read
      const { error: readError } = await supabase.from("admin_notifications").update({ is_read: true }).eq("id", notification.id);
      if (readError) throw readError;

      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["admin-unread-notifications"] });
      toast({ title: "Access granted ✓", description: `${rows.length} module(s) approved.` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setApprovingId(null);
  };

  /* ─── Computed ─── */
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const filtered = notifications.filter(n => {
    if (filter === "unread") return !n.is_read;
    if (filter === "orders") return ["new_order", "payment_received", "order_ready", "order_updated"].includes(n.type);
    if (filter === "stock") return ["low_stock", "out_of_stock"].includes(n.type);
    if (filter === "other") return ["new_application", "new_message"].includes(n.type);
    return true;
  });

  /* ─── Selection helpers ─── */
  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(n => n.id)));
    }
  };

  /* ── Tab pill ── */
  const TabPill = ({ id, label, count }: { id: FilterTab; label: string; count?: number }) => (
    <button
      onClick={() => { setFilter(id); setSelected(new Set()); }}
      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${filter === id
          ? "bg-primary text-primary-foreground shadow-sm"
          : "bg-background border border-border text-muted-foreground hover:border-primary/40 hover:text-primary"
        }`}
    >
      {label}
      {count !== undefined && count > 0 && (
        <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${filter === id ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
          {count}
        </span>
      )}
    </button>
  );

  /* ══════════════════════════════════════════════════ RENDER ══════════════════════════════════════════════════ */
  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Alerts & Notifications
            {unreadCount > 0 && (
              <span className="bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                {unreadCount} new
              </span>
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {notifications.length} total · auto-refreshes every 30s
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors px-3 py-1.5 rounded-lg hover:bg-primary/10 border border-border"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {unreadCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="gap-1.5 text-xs"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* ── Stats bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total", value: notifications.length, color: "bg-muted/50 border-border text-foreground" },
          { label: "Unread", value: unreadCount, color: "bg-primary/10 border-primary/30 text-primary" },
          { label: "Orders", value: notifications.filter(n => ["new_order", "payment_received", "order_ready", "order_updated"].includes(n.type)).length, color: "bg-info/10 border-info/20 text-info" },
          { label: "Stock", value: notifications.filter(n => ["low_stock", "out_of_stock"].includes(n.type)).length, color: "bg-warning/10 border-warning/20 text-warning" },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-3 ${s.color}`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs font-medium mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Filter tabs ── */}
      <div className="flex items-center gap-2 flex-wrap">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        <TabPill id="all" label="All" count={notifications.length} />
        <TabPill id="unread" label="Unread" count={unreadCount} />
        <TabPill id="orders" label="Orders" />
        <TabPill id="stock" label="Stock" />
        <TabPill id="other" label="Other" />
      </div>

      {/* ── Bulk action bar ── */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-primary/10 border border-primary/30 rounded-xl px-4 py-2.5">
          <p className="text-sm font-medium text-primary flex-1">
            {selected.size} selected
          </p>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs border-primary/30 text-primary hover:bg-primary/10"
            onClick={() => markSelectedRead.mutate([...selected])}
            disabled={markSelectedRead.isPending}
          >
            <Check className="h-3.5 w-3.5" /> Mark Read
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs border-destructive/20 text-destructive hover:bg-destructive/10"
            onClick={() => {
              if (confirm(`Delete ${selected.size} notification(s)?`)) deleteSelected.mutate([...selected]);
            }}
            disabled={deleteSelected.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
          <button onClick={() => setSelected(new Set())} className="text-xs text-muted-foreground hover:text-foreground">
            Cancel
          </button>
        </div>
      )}

      {/* ── Notifications feed ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">

        {/* select-all header */}
        {filtered.length > 0 && (
          <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-muted/30">
            <input
              type="checkbox"
              checked={selected.size === filtered.length && filtered.length > 0}
              onChange={toggleSelectAll}
              className="w-4 h-4 accent-primary rounded"
            />
            <p className="text-xs text-muted-foreground">
              {filtered.length} notification{filtered.length !== 1 ? "s" : ""}
              {filter !== "all" ? ` in "${filter}"` : ""}
            </p>
          </div>
        )}

        {isLoading && (
          <div className="py-16 text-center text-muted-foreground text-sm animate-pulse">Loading…</div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="py-20 text-center">
            <BellOff className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm font-medium">No notifications here</p>
            <p className="text-muted-foreground text-xs mt-1">
              {filter !== "all" ? "Try switching to a different filter." : "You're all caught up!"}
            </p>
          </div>
        )}

        {filtered.map((n, idx) => {
          const cfg = TYPE_CONFIG[n.type] || DEFAULT_CONFIG;
          const Icon = cfg.icon;
          const isSelected = selected.has(n.id);

          return (
            <div
              key={n.id}
              className={`flex items-start gap-4 px-5 py-4 border-b border-border/50 last:border-0 transition-colors ${!n.is_read ? "bg-primary/5" : "hover:bg-muted/20"
                } ${isSelected ? "bg-primary/10" : ""}`}
            >
              {/* checkbox */}
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleSelect(n.id)}
                className="w-4 h-4 accent-primary rounded mt-1 shrink-0"
              />

              {/* icon */}
              <div className={`w-9 h-9 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                <Icon className={`h-4 w-4 ${cfg.color}`} />
              </div>

              {/* content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className={`text-sm font-semibold ${n.is_read ? "text-foreground" : "text-foreground"}`}>
                    {n.title}
                  </p>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${cfg.bg} ${cfg.color}`}>
                    {cfg.label}
                  </span>
                  {!n.is_read && (
                    <Circle className="h-2 w-2 fill-primary text-primary shrink-0" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.message}</p>
                <p className="text-xs text-muted-foreground mt-1.5">{formatTime(n.created_at)}</p>
              </div>

              {/* approve button for access requests */}
              {n.type === "access_request" && isSuperAdmin && !n.is_read && (
                <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                  <Button
                    size="sm"
                    onClick={() => handleApprove(n)}
                    disabled={approvingId === n.id || denyingId === n.id}
                    className="gap-1.5 text-xs"
                  >
                    {approvingId === n.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeny(n)}
                    disabled={approvingId === n.id || denyingId === n.id}
                    className="gap-1.5 text-xs border-destructive/20 text-destructive hover:bg-destructive/10"
                  >
                    {denyingId === n.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                    Deny
                  </Button>
                </div>
              )}

              {/* mark read button */}
              {!n.is_read && (
                <button aria-label="Mark as read"
                  onClick={() => markRead.mutate(n.id)}
                  title="Mark as read"
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors shrink-0 mt-0.5"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AdminNotifications;
