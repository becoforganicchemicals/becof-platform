import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircleQuestion, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logAdminActivity } from "@/lib/audit-logger";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

type Filter = "pending" | "published" | "rejected" | "all";
type Question = {
  id: string; question: string; answer: string | null; status: string; author_name: string;
  created_at: string; product_id: string; products: { name: string; slug: string } | null;
};

// Admin → Questions: answer customers' product questions. A question shows
// on the product page only once it has an answer and is published.
const AdminProductQuestions = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("pending");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const { data: questions = [], isLoading } = useQuery({
    queryKey: ["admin-product-questions", filter],
    queryFn: async () => {
      let q = supabase
        .from("product_questions")
        .select("id, question, answer, status, author_name, created_at, product_id, products (name, slug)")
        .order("created_at", { ascending: filter === "pending" });
      if (filter !== "all") q = q.eq("status", filter);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Question[];
    },
  });

  const update = async (q: Question, status: "published" | "rejected" | "pending") => {
    const answer = (drafts[q.id] ?? q.answer ?? "").trim();
    if (status === "published" && answer.length < 2) { toast.error("Write an answer before publishing."); return; }
    setBusy(q.id);
    const { error } = await supabase.from("product_questions").update({
      status,
      answer: answer || null,
      ...(status === "published" ? { answered_by: user?.id ?? null, answered_at: new Date().toISOString() } : {}),
    }).eq("id", q.id);
    setBusy(null);
    if (error) { toast.error("Could not save: " + error.message); return; }
    logAdminActivity({ action: "UPDATE", targetTable: "product_questions", targetId: q.id, afterData: { status } });
    toast.success(status === "published" ? "Answer published on the product page" : status === "rejected" ? "Question hidden" : "Moved back to pending");
    queryClient.invalidateQueries({ queryKey: ["admin-product-questions"] });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Product questions</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Answer customers&apos; questions. Only published answers appear on the product page.
          </p>
        </div>
        <MessageCircleQuestion className="h-6 w-6 text-muted-foreground" aria-hidden />
      </div>

      <div className="flex gap-2 flex-wrap">
        {(["pending", "published", "rejected", "all"] as Filter[]).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} className="capitalize">
            {f === "rejected" ? "Hidden" : f}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No {filter === "all" ? "" : filter === "rejected" ? "hidden " : `${filter} `}questions.</p>
      ) : (
        <div className="space-y-6">
          {questions.map((q) => (
            <Card key={q.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <p className="text-xs text-muted-foreground">
                    {q.products?.name ?? "Product"} · {q.author_name} · {new Date(q.created_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                  <StatusBadge status={q.status === "rejected" ? "hidden" : q.status} tone={q.status === "published" ? "success" : q.status === "rejected" ? "neutral" : "warning"} />
                </div>
                <p className="font-semibold whitespace-pre-line">{q.question}</p>
                <label htmlFor={`answer-${q.id}`} className="sr-only">Answer</label>
                <Textarea
                  id={`answer-${q.id}`}
                  rows={3}
                  placeholder="Write the answer customers will see…"
                  value={drafts[q.id] ?? q.answer ?? ""}
                  onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value.slice(0, 4000) }))}
                />
                <div className="flex flex-wrap gap-2 justify-end">
                  {q.status !== "rejected" && (
                    <Button size="sm" variant="outline" disabled={busy === q.id} onClick={() => update(q, "rejected")}>Hide question</Button>
                  )}
                  {q.status === "rejected" && (
                    <Button size="sm" variant="outline" disabled={busy === q.id} onClick={() => update(q, "pending")}>Move to pending</Button>
                  )}
                  <Button size="sm" disabled={busy === q.id} onClick={() => update(q, "published")} className="gap-2">
                    {busy === q.id && <Loader2 className="h-4 w-4 animate-spin" />}
                    {q.status === "published" ? "Update answer" : "Publish answer"}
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

export default AdminProductQuestions;
