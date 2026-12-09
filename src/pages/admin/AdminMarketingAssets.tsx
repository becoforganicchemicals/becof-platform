import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Upload, Download, Trash2, Loader2, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logAdminActivity } from "@/lib/audit-logger";
import {
  categoryLabel, downloadAsset, formatBytes, MARKETING_BUCKET, MARKETING_CATEGORIES, MAX_ASSET_BYTES, type MarketingAsset,
} from "@/lib/marketingAssets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import StatusBadge from "@/components/shared/StatusBadge";
import { toast } from "sonner";

const selectClass = "w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary";

// Admin → Marketing kit: files approved distributors can download from
// their dashboard (logos, posters, social posts, product photos…).
const AdminMarketingAssets = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("poster");
  const [uploading, setUploading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["admin-marketing-assets"],
    queryFn: async () => {
      const { data, error } = await supabase.from("marketing_assets").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as MarketingAsset[];
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-marketing-assets"] });

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { toast.error("Choose a file to upload."); return; }
    if (file.size > MAX_ASSET_BYTES) { toast.error("Files can be up to 50 MB."); return; }
    if (title.trim().length < 2) { toast.error("Give the file a title distributors will understand."); return; }
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80);
      const path = `${category}/${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage.from(MARKETING_BUCKET).upload(path, file, { contentType: file.type || undefined });
      if (upErr) throw upErr;
      const { data, error } = await supabase.from("marketing_assets").insert({
        title: title.trim(), description: description.trim() || null, category,
        file_path: path, file_name: file.name.slice(0, 200), mime_type: file.type || null, size_bytes: file.size,
        created_by: user?.id ?? null,
      }).select("id").single();
      if (error) {
        await supabase.storage.from(MARKETING_BUCKET).remove([path]);
        throw error;
      }
      logAdminActivity({ action: "INSERT", targetTable: "marketing_assets", targetId: data?.id ?? null, afterData: { title: title.trim(), category } });
      toast.success("Added to the marketing kit");
      setFile(null); setTitle(""); setDescription("");
      setFileInputKey((k) => k + 1); // clears the file picker
      refresh();
    } catch (err) {
      toast.error("Upload failed: " + (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const togglePublished = async (a: MarketingAsset) => {
    const { error } = await supabase.from("marketing_assets").update({ published: !a.published }).eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    logAdminActivity({ action: "UPDATE", targetTable: "marketing_assets", targetId: a.id, afterData: { published: !a.published } });
    refresh();
  };

  const remove = async (a: MarketingAsset) => {
    if (!window.confirm(`Delete "${a.title}" from the marketing kit?`)) return;
    const { error } = await supabase.from("marketing_assets").delete().eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    await supabase.storage.from(MARKETING_BUCKET).remove([a.file_path]);
    logAdminActivity({ action: "DELETE", targetTable: "marketing_assets", targetId: a.id });
    toast.success("Deleted");
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Marketing kit</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Files your distributors can download to promote Becof products.</p>
        </div>
        <Megaphone className="h-6 w-6 text-muted-foreground" aria-hidden />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a file</CardTitle>
          <CardDescription>Images, PDFs or zip files up to 50 MB. Only approved distributors can download them.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={upload} className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="asset-title">Title</Label>
              <Input id="asset-title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 160))} placeholder="e.g. RootMax A3 shop poster" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-category">Type</Label>
              <select id="asset-category" value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass}>
                {MARKETING_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="asset-description">Description (optional)</Label>
              <Textarea id="asset-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value.slice(0, 1000))}
                placeholder="How to use it, e.g. print in colour on A3 and display at the counter" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-file">File</Label>
              <Input key={fileInputKey} id="asset-file" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
            <div className="flex items-end justify-end">
              <Button type="submit" disabled={uploading} className="gap-2">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : assets.length === 0 ? (
        <p className="text-sm text-muted-foreground">The marketing kit is empty. Upload your logo, posters and product photos above.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {assets.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-tight">{a.title}</p>
                  <StatusBadge tone={a.published ? "success" : "neutral"}>{a.published ? "Visible" : "Hidden"}</StatusBadge>
                </div>
                <p className="text-xs text-muted-foreground">{categoryLabel(a.category)} · {a.file_name} {a.size_bytes ? `· ${formatBytes(a.size_bytes)}` : ""}</p>
                {a.description && <p className="text-sm text-muted-foreground">{a.description}</p>}
                <div className="flex flex-wrap gap-1 pt-1">
                  <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => downloadAsset(a).catch(() => toast.error("Could not open the file."))}>
                    <Download className="h-3.5 w-3.5" /> Download
                  </Button>
                  <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => togglePublished(a)}>
                    {a.published ? <><EyeOff className="h-3.5 w-3.5" /> Hide</> : <><Eye className="h-3.5 w-3.5" /> Show</>}
                  </Button>
                  <Button size="sm" variant="ghost" className="gap-1.5 text-destructive" onClick={() => remove(a)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminMarketingAssets;
