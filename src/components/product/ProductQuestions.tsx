import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircleQuestion, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

type Question = {
  id: string;
  author_name: string;
  question: string;
  answer: string | null;
  status: string;
  created_at: string;
  answered_at: string | null;
};

const MIN_QUESTION = 10;
const MAX_QUESTION = 1000;
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

// Questions and answers on a product page. Signed-in customers ask; only
// questions answered by Becof's team are published (see migration 0010).
const ProductQuestions = ({ productId, productName }: { productId: string; productName: string }) => {
  const { user, profile } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // RLS returns published questions, plus the signed-in person's own pending ones.
    supabase
      .from("product_questions")
      .select("id, author_name, question, answer, status, created_at, answered_at")
      .eq("product_id", productId)
      .neq("status", "rejected")
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (!cancelled) setQuestions((data as Question[]) || []); });
    return () => { cancelled = true; };
  }, [productId, user?.id]);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = text.trim();
    if (question.length < MIN_QUESTION) { toast.error(`Please write at least ${MIN_QUESTION} characters.`); return; }
    if (!user) return;
    setSending(true);
    // First name only: questions are public once answered.
    const firstName = (profile?.full_name || "").trim().split(/\s+/)[0] || "Customer";
    const { data, error } = await supabase
      .from("product_questions")
      .insert({ product_id: productId, user_id: user.id, author_name: firstName.slice(0, 80).padEnd(2, "."), question })
      .select("id, author_name, question, answer, status, created_at, answered_at")
      .single();
    setSending(false);
    if (error || !data) {
      toast.error(error?.message?.includes("5 questions") ? "You can ask up to 5 questions a day." : "Your question could not be sent. Please try again.");
      return;
    }
    setQuestions((qs) => [data as Question, ...qs]);
    setText("");
    toast.success("Question sent. It will appear here once our team has answered it.");
  };

  const published = questions.filter((q) => q.status === "published");
  const mine = questions.filter((q) => q.status === "pending");

  return (
    <div className="mt-16 pt-10 border-t border-border">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-10">
        <div className="min-w-0 space-y-6">
          <div>
            <h2 className="text-2xl font-bold">Questions and answers</h2>
            <p className="text-sm text-muted-foreground mt-1">Answered by the Becof technical team.</p>
          </div>

          {mine.length > 0 && (
            <div className="space-y-3">
              {mine.map((q) => (
                <div key={q.id} className="rounded-2xl border border-warning/20 bg-warning/10 p-4">
                  <p className="text-sm font-semibold">{q.question}</p>
                  <p className="text-xs text-muted-foreground mt-1">Your question · waiting for an answer from our team</p>
                </div>
              ))}
            </div>
          )}

          {published.length === 0 ? (
            <p className="text-sm text-muted-foreground">No questions about {productName} yet. Be the first to ask.</p>
          ) : (
            <div className="space-y-6">
              {published.map((q) => (
                <div key={q.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
                  <div>
                    <p className="font-semibold">Q: {q.question}</p>
                    <p className="text-xs text-muted-foreground mt-1">{q.author_name} · {formatDate(q.created_at)}</p>
                  </div>
                  <div className="border-l-4 border-primary pl-4">
                    <p className="text-sm whitespace-pre-line">{q.answer}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Becof team{q.answered_at ? ` · ${formatDate(q.answered_at)}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm h-fit space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <MessageCircleQuestion className="h-4 w-4 text-primary" aria-hidden /> Ask a question
          </h3>
          {user ? (
            <form onSubmit={ask} className="space-y-3">
              <label htmlFor="product-question" className="sr-only">Your question</label>
              <Textarea
                id="product-question"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_QUESTION))}
                placeholder={`e.g. Can I use ${productName} on young seedlings?`}
                rows={4}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">{text.trim().length}/{MAX_QUESTION}</span>
                <Button type="submit" disabled={sending || text.trim().length < MIN_QUESTION} className="gap-2">
                  {sending && <Loader2 className="h-4 w-4 animate-spin" />} Send question
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Your first name is shown with your question once our team has answered it.
              </p>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Sign in to ask our team about this product.</p>
              <Link to="/signin"><Button variant="outline" className="w-full">Sign in to ask</Button></Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductQuestions;
