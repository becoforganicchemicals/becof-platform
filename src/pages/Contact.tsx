import Layout from "@/components/layout/Layout";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Phone, Mail, Clock, CheckCircle, Loader2, ArrowRight } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import SEO from "@/components/SEO";
import PageHeader from "@/components/shared/PageHeader";
import { trackMetaEvent } from "@/lib/metaPixel";
import { isValidEmail, trimmedLength } from "@/lib/validation";
import { functionErrorMessage } from "@/lib/functionError";

const contactDetails = [
  { icon: Phone, label: "Call Us", value: "+254 735 283 397", sub: "Mon–Fri, 8AM–6PM EAT" },
  { icon: Mail, label: "Email Us", value: "info@becoforganic.com", sub: "We reply within 24 hours" },
  { icon: MapPin, label: "Find Us", value: "Ongata Rongai", sub: "Kajiado County, Kenya" },
  { icon: Clock, label: "Open Hours", value: "Mon–Fri: 8AM – 6PM", sub: "East Africa Time" },
];

const TOPICS = [
  "Product Inquiry",
  "Bulk / Wholesale Order",
  "Partnership Opportunity",
  "Technical Support",
  "Sustainability & Certification",
  "Media & Press",
  "Other",
];

/* ══════════════════════════════════════════════════════════════════ */
const Contact = () => {
  const [form, setForm] = useState({
    name: "", email: "", phone: "", topic: "", message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError("Please fill in your name, email, and message."); return;
    }
    // Same limits as the contact_messages insert policy (see lib/validation.ts).
    if (trimmedLength(form.name) < 2) {
      setError("Please enter your full name."); return;
    }
    if (!isValidEmail(form.email)) {
      setError("Please enter a valid email address, like jane@example.com."); return;
    }
    if (trimmedLength(form.message) < 2) {
      setError("Please tell us a little more in your message."); return;
    }
    setError("");
    setSubmitting(true);

    const clean = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      topic: form.topic || null,
      message: form.message.trim(),
    };

    const sorry = "Sorry, your message could not be sent. Please try again, or email us at info@becoforganic.com.";

    // send-contact-email saves the message to the admin inbox and then emails
    // the team, so every email belongs to a saved message. Never show "sent"
    // for a message that never reached the inbox.
    const { data, error: fnError } = await supabase.functions.invoke("send-contact-email", { body: clean });
    const status = (fnError as { context?: { status?: number } } | null)?.context?.status ?? 0;
    if (fnError && status >= 400 && status < 500) {
      // The function refused the input: show its reason.
      console.error("Contact message not saved:", fnError);
      setError(await functionErrorMessage(fnError, sorry));
      setSubmitting(false);
      return;
    }
    // Function unreachable or failed, or an older deployment that only emails
    // and does not save: save directly so the message still reaches the inbox.
    // (The function never fails after saving, so this cannot duplicate.)
    if (fnError || !data?.saved) {
      const { error: saveError } = await supabase.from("contact_messages").insert(clean);
      if (saveError) {
        console.error("Contact message not saved:", saveError);
        setError(sorry);
        setSubmitting(false);
        return;
      }
    }

    trackMetaEvent("Lead", { content_name: "Contact form", content_category: form.topic || undefined });
    setSubmitting(false);
    setSubmitted(true);
  };

  /* ══════════════════════════════════════════════════ RENDER ══════════════════════════════════════════════════ */
  return (
    <Layout>
      <SEO
        title="Contact Us"
        description="Get in touch with Becof Organic Chemicals for product inquiries, bulk orders, or partnership opportunities."
        url="https://www.becoforganicchemicals.com/contact"
      />

      <PageHeader
        eyebrow="Get in touch"
        title={<>Let's grow <span className="italic">together.</span></>}
        description="Whether you have a question about our products, a bulk order, or just want to say hello — we'd love to hear from you."
      />

      <section className="py-12 md:py-16">
          <div className="container">

            {/* ── Main grid ── */}
            <div className="grid lg:grid-cols-5 gap-10 items-start">

              {/* ── LEFT: contact cards + brand note ── */}
              <motion.div
                className="lg:col-span-2 space-y-4"
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
              >
                {contactDetails.map((c, i) => (
                  <motion.div
                    key={c.label}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + i * 0.08 }}
                    className="flex items-start gap-4 p-5 bg-card rounded-2xl border border-border shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all"
                  >
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                      <c.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{c.label}</p>
                      <p className="font-semibold text-foreground mt-0.5">{c.value}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{c.sub}</p>
                    </div>
                  </motion.div>
                ))}

                {/* brand note */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="mt-6 p-5 rounded-2xl bg-primary text-primary-foreground"
                >
                  <p className="font-heading text-lg font-bold mb-1 italic">
                    "Rooted in nature,<br />driven by science."
                  </p>
                  <p className="text-primary-foreground/85 text-xs mt-2 leading-relaxed">
                    Becof Organic Chemicals Limited is committed to sustainable agriculture across Kenya and East Africa.
                  </p>
                  <div className="mt-4 pt-4 border-t border-primary-foreground/20 flex items-center gap-3">
                    <div className="w-8 h-8 bg-primary-foreground/15 rounded-full flex items-center justify-center">
                      <Mail className="h-4 w-4" aria-hidden />
                    </div>
                    <div>
                      <p className="text-primary-foreground/85 text-xs">Email us at</p>
                      <p className="text-sm font-bold">info@becoforganic.com</p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>

              {/* ── RIGHT: form ── */}
              <motion.div
                className="lg:col-span-3"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">

                  {/* form header strip */}
                  <div className="px-8 py-6 border-b border-border flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-foreground text-xl">
                        Send Us a Message
                      </h2>
                      <p className="text-muted-foreground text-sm mt-0.5">We'll get back to you within 24 hours.</p>
                    </div>
                    <div className="hidden sm:flex gap-1.5" aria-hidden>
                      <div className="w-3 h-3 rounded-full bg-primary/20" />
                      <div className="w-3 h-3 rounded-full bg-primary/50" />
                      <div className="w-3 h-3 rounded-full bg-primary" />
                    </div>
                  </div>

                  {submitted ? (
                    <div className="px-8 py-16 text-center">
                      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-5">
                          <CheckCircle className="h-8 w-8 text-primary" />
                        </div>
                        <h3 className="text-2xl font-bold text-foreground mb-2">
                          Message Sent!
                        </h3>
                        <p className="text-muted-foreground max-w-sm mx-auto">
                          Thank you, <strong>{form.name}</strong>. We've received your message and will reply to{" "}
                          <strong>{form.email}</strong> within 24 hours.
                        </p>
                        <button
                          onClick={() => { setSubmitted(false); setForm({ name: "", email: "", phone: "", topic: "", message: "" }); }}
                          className="mt-6 text-sm text-primary hover:text-primary underline underline-offset-2"
                        >
                          Send another message
                        </button>
                      </motion.div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="px-8 py-8 space-y-5">
                      {/* Name + Email */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Full Name <span className="text-primary">*</span>
                          </label>
                          <Input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            required
                            placeholder="Jane Wanjiku"
                            className="h-11 rounded-xl border-border focus:border-primary focus:ring-primary/20"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Email Address <span className="text-primary">*</span>
                          </label>
                          <Input
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            placeholder="jane@example.com"
                            className="h-11 rounded-xl border-border focus:border-primary focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      {/* Phone + Topic */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Phone Number <span className="text-muted-foreground">(optional)</span>
                          </label>
                          <Input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="+254 7XX XXX XXX"
                            className="h-11 rounded-xl border-border focus:border-primary"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Topic
                          </label>
                          <select
                            name="topic"
                            value={form.topic}
                            onChange={handleChange}
                            className="w-full h-11 border border-border rounded-xl px-3 py-2 bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="">Select a topic…</option>
                            {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>

                      {/* Message */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Message <span className="text-primary">*</span>
                        </label>
                        <Textarea
                          name="message"
                          value={form.message}
                          onChange={handleChange}
                          required
                          rows={5}
                          placeholder="Tell us how we can help you…"
                          className="rounded-xl border-border focus:border-primary focus:ring-primary/20 resize-none"
                        />
                      </div>

                      {error && (
                        <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-2">
                          {error}
                        </p>
                      )}

                      <Button
                        type="submit"
                        disabled={submitting}
                        size="lg"
                        className="w-full h-12 rounded-xl text-base font-semibold gap-2 transition-all"
                      >
                        {submitting ? (
                          <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</>
                        ) : (
                          <>Send Message <ArrowRight className="h-4 w-4" /></>
                        )}
                      </Button>

                      <p className="text-xs text-center text-muted-foreground">
                        Your message goes directly to our team at{" "}
                        <span className="text-muted-foreground font-medium">info@becoforganic.com</span>
                      </p>
                    </form>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </section>
    </Layout>
  );
};

export default Contact;
