import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Leaf, Mail, Lock,
  Loader2, ArrowRight, Eye, EyeOff, CheckCircle2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getRoleRedirect } from "@/App";
import SEO from "@/components/SEO";

const SignIn = () => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [selectedRole] = useState("farmer"); // Always farmer for self-registration
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, role, loading: authLoading } = useAuth();

  // Already logged in — go to portal
  useEffect(() => {
    if (!authLoading && user && role) {
      navigate(getRoleRedirect(role), { replace: true });
    }
  }, [user, role, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "register") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, role: selectedRole },
            emailRedirectTo: `${window.location.origin}/signin`,
          },
        });
        if (signUpError) throw signUpError;

        // Handle auto-confirmed users (dev env)
        if (data.user) {
          // Use limit(1) NOT maybeSingle(): maybeSingle() errors when multiple
          // rows exist (e.g. from a DB trigger), which would make existingRole=null
          // and cause a duplicate "farmer" row to be inserted on top of a real role.
          const { data: existingRoles } = await supabase
            .from("user_roles")
            .select("id")
            .eq("user_id", data.user.id)
            .limit(1);

          if (!existingRoles || existingRoles.length === 0) {
            await supabase.from("user_roles").insert([{
              user_id: data.user.id,
              role: selectedRole as "farmer",
            }]);
          }

          // The handle_new_user() DB trigger creates the profile row
          // synchronously as part of signUp() above, so by the time we get
          // here it already exists — attaching the referral has to be an
          // UPDATE onto that row, not something bundled into an INSERT that
          // (almost) never actually runs. Resolve a stored referral code
          // (captured on landing from a shared link) to the referrer's
          // user_id; invalid/missing code just means no referrer — never
          // blocks signup. The `.is("referred_by_user_id", null)` filter
          // keeps this a no-op if a referrer somehow got set already.
          const refCode = localStorage.getItem("becof-referral-code");
          if (refCode) {
            try {
              const { data: referrerId } = await supabase.rpc("resolve_referral_code", { _code: refCode });
              if (referrerId && referrerId !== data.user.id) {
                await supabase
                  .from("profiles")
                  .update({ referred_by_user_id: referrerId })
                  .eq("user_id", data.user.id)
                  .is("referred_by_user_id", null);
              }
            } catch { /* ignore */ }
            localStorage.removeItem("becof-referral-code");
          }

          // Fallback in case the trigger didn't run (disabled/removed) — make
          // sure the profile (and full_name) exists regardless.
          const { data: existingProfile } = await supabase
            .from("profiles")
            .select("id")
            .eq("user_id", data.user.id)
            .maybeSingle();

          if (!existingProfile) {
            await supabase.from("profiles").insert({
              user_id: data.user.id,
              full_name: fullName,
            });
          }
        }

        setRegistered(true);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;

        // Check must_change_password flag
        const { data: profileData } = await supabase
          .from("profiles")
          .select("must_change_password")
          .eq("user_id", data.user.id)
          .maybeSingle();

        if (profileData?.must_change_password) {
          navigate("/profile?tab=security&force_password=true", { replace: true });
          toast({ title: "Welcome! Please change your temporary password to continue." });
          return;
        }

        // Navigation is handled by the useEffect below once AuthContext resolves
        // the role from the DB. Do NOT query user_roles here — maybeSingle() will
        // error when duplicate rows exist (e.g. from a DB trigger), causing the
        // wrong redirect. AuthContext's fetchUserData picks the highest-priority role.
        toast({ title: "Welcome back!" });
      }
    } catch (error: any) {
      toast({
        title: "Something went wrong",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ title: "Enter your email address first" });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/signin`,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Password reset email sent — check your inbox" });
    }
  };

  // ── Email verification sent ───────────────────────────────────────────────
  if (registered) {
    return (
      <Layout>
        <section className="py-12 md:py-16 min-h-[80vh] flex items-center">
          <div className="container">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-card border border-border rounded-2xl p-10 shadow-lg text-center max-w-md mx-auto"
            >
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 className="h-8 w-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Check your email</h2>
              <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                We sent a verification link to <strong>{email}</strong>.
                Click it to activate your account, then come back to sign in.
              </p>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => { setRegistered(false); setMode("login"); }}
              >
                Back to Sign In <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>
          </div>
        </section>
      </Layout>
    );
  }

  // ── Main form ─────────────────────────────────────────────────────────────
  return (
    <Layout>
      {/* Worth indexing (unlike Cart/Checkout/Profile) — a returning
          customer searching "becof sign in" should be able to find it. */}
      <SEO
        title="Sign In"
        description="Sign in or create an account with Becof Organic Chemicals to shop, track orders, and manage your loyalty rewards."
        url="https://www.becoforganicchemicals.com/signin"
      />
      <section className="py-12 md:py-16 min-h-[80vh] flex items-center">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden max-w-md mx-auto"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-secondary px-8 py-7 text-primary-foreground">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Leaf className="h-5 w-5" />
                </div>
                <span className="font-semibold tracking-wide text-sm uppercase opacity-90">
                  Becof Organic Chemicals
                </span>
              </div>
              <h1 className="text-2xl font-bold leading-tight">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="text-primary-foreground/75 text-sm mt-1">
                {mode === "login"
                  ? "Sign in to access your portal"
                  : "Join the sustainable agriculture revolution"}
              </p>
            </div>

            {/* Mode tabs */}
            <div className="flex border-b border-border">
              {(["login", "register"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`flex-1 py-3 text-sm font-medium transition-colors ${mode === m
                      ? "text-primary border-b-2 border-primary bg-primary/5"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  {m === "login" ? "Sign In" : "Register"}
                </button>
              ))}
            </div>

            {/* Form */}
            <div className="p-8">
              <AnimatePresence mode="wait">
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: mode === "login" ? -8 : 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  {/* Register-only fields */}
                  {mode === "register" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="fullName">Full Name</Label>
                      <Input
                        id="fullName"
                        placeholder="Jane Wanjiku"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        required
                        className="h-11"
                      />
                    </div>
                  )}

                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        className="pl-9 h-11"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      {mode === "login" && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-xs text-primary hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="password"
                        type={showPass ? "text" : "password"}
                        placeholder={mode === "register" ? "Min. 6 characters" : "Your password"}
                        className="pl-9 pr-10 h-11"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                      <button aria-label={showPass ? "Hide password" : "Show password"}
                        type="button"
                        onClick={() => setShowPass(s => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPass
                          ? <EyeOff className="h-4 w-4" />
                          : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 gap-2 font-semibold"
                    disabled={loading}
                  >
                    {loading
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : mode === "login"
                        ? <><ArrowRight className="h-4 w-4" /> Sign In</>
                        : <><CheckCircle2 className="h-4 w-4" /> Create Account</>
                    }
                  </Button>
                </motion.form>
              </AnimatePresence>

              <p className="text-center text-sm text-muted-foreground mt-6">
                {mode === "login" ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={() => setMode(mode === "login" ? "register" : "login")}
                  className="text-primary font-medium hover:underline"
                >
                  {mode === "login" ? "Register" : "Sign In"}
                </button>
              </p>

              {mode === "register" && (
                <p className="text-center text-xs text-muted-foreground mt-3 pt-3 border-t border-border">
                  Want to become a distributor?{" "}
                  <a href="/partners" className="text-primary hover:underline font-medium">
                    Apply through our Partners page
                  </a>
                </p>
              )}

              <p className="text-center text-xs text-muted-foreground mt-4 pt-4 border-t border-border">
                Admin or Super Admin accounts are created by the system administrator.
              </p>
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
};

export default SignIn;
