import Layout from "@/components/layout/Layout";
import { motion } from "framer-motion";
import SEO from "@/components/SEO";
import PageHeader from "@/components/shared/PageHeader";
import { organizationSchema, breadcrumbSchema } from "@/lib/structuredData";
import { founders, team } from "@/lib/team";
import { FounderProfile, TeamGrid } from "@/components/about/Team";
import { Target, Eye, Leaf, Users, Scale, Lightbulb, Handshake, TrendingUp, Globe, Smile, Settings, Rocket } from "lucide-react";


const values = [
  {
    icon: Leaf,
    title: "Sustainability",
    desc: "We are committed to sustainable product development that safeguards future generations and the planet.",
  },
  {
    icon: Users,
    title: "Community",
    desc: "We empower farmers and agricultural communities across Africa through innovation and partnership.",
  },
  {
    icon: Scale,
    title: "Integrity",
    desc: "We uphold ethical, transparent, and accountable practices in every aspect of our operations.",
  },
  {
    icon: Lightbulb,
    title: "Innovation",
    desc: "We pioneer biotechnology-driven solutions that redefine sustainable agriculture.",
  },
  {
    icon: Handshake,
    title: "Customer-Centricity",
    desc: "We deeply understand and serve the unique needs of farmers, distributors, and partners.",
  },
];


const principles = [
  {
    icon: TrendingUp,
    title: "Betterment",
    desc: "A relentless commitment to improvement, progress, and industry advancement.",
  },
  {
    icon: Globe,
    title: "Environment",
    desc: "Eco-conscious innovation that reduces pollution and preserves natural ecosystems.",
  },
  {
    icon: Smile,
    title: "Customer Satisfaction",
    desc: "Delivering dependable, high-quality solutions that farmers trust.",
  },
  {
    icon: Settings,
    title: "Optimization",
    desc: "Enhancing efficiency, performance, and sustainable outcomes in every process.",
  },
  {
    icon: Rocket,
    title: "Future",
    desc: "Shaping the next era of sustainable chemical solutions and agricultural resilience.",
  },
];

const timeline = [
  {
    date: "October 2023",
    title: "Where It Started",
    description:
      "Benjamin Baya registered Becof Chemicals as a business name, planting the first seeds of a sustainable chemical vision.",
  },
  {
    date: "December 2023",
    title: "Kenya Innovation Week & Presidential Innovation Award",
    description:
      "Through its partnership with the Kenya National Innovation Agency (KeNIA), Becof exhibited its products at Kenya Innovation Week 2023, Commonwealth Edition, in Nairobi. Benjamin Baya pitched Becof and won the Presidential Innovation Challenge & Award 2023–2024 as Top Innovator for Kilifi County, earning the company a KES 500,000 enterprise grant.",
  },
  {
    date: "December 27, 2023",
    title: "First Operations",
    description:
      "Trading as Becof Chemicals, the business began operations, focused on redefining chemical manufacturing for environmental safety and agricultural transformation.",
  },
  {
    date: "September 3–8, 2024",
    title: "Mombasa International Show 2024",
    description:
      "Through its partnership with the National Commission for Science, Technology and Innovation (NACOSTI), Becof exhibited its products at the Mombasa International Show, introducing large crowds of farmers and visitors on the coast to organic alternatives to synthetic farm chemicals.",
  },
  {
    date: "September 23–29, 2024",
    title: "Nairobi International Trade Fair 2024",
    description:
      "Again through NACOSTI, Becof exhibited its products at the Nairobi International Trade Fair, meeting large numbers of farmers, agro-dealers and potential partners in the capital.",
  },
  {
    date: "November 20, 2024",
    title: "Becof Organic Chemicals Limited Founded",
    description:
      "The company was founded on its incorporation as a private limited company, with Benjamin Baya and Andrew Omwenga as co-founders and director shareholders, building on the work begun as Becof Chemicals.",
  },
  {
    date: "September 29 – October 5, 2025",
    title: "Nairobi International Trade Fair 2025",
    description:
      "Becof returned to the Nairobi International Trade Fair through its NACOSTI partnership, exhibiting its products to farmers, agro-dealers and partners for a second year.",
  },
  {
    date: "October 27–31, 2025",
    title: "Pwani Innovation Week 2025",
    description:
      "Through its partnership with KeNIA, Becof exhibited its products at Pwani Innovation Week in Mombasa, showcasing organic farm inputs to innovators, farmers and partners from across the coast region.",
  },
  {
    date: "Present",
    title: "Building the Future",
    description:
      "Becof continues pioneering eco-friendly agricultural solutions that protect human health and nurture the environment.",
  },
];


const About = () => (
  <Layout>
    <SEO
      title="About"
      description="Learn about our company, leadership, and commitment to sustainable organic chemical manufacturing."
      url="https://www.becoforganicchemicals.com/about"
      jsonLd={[organizationSchema, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "About", path: "/about" }])]}
    />
    <PageHeader
      align="center"
      eyebrow="Who we are"
      title="About Becof"
      description="Founded in November 2024, Becof Organic Chemicals Limited is an agri-biotechnology company transforming agricultural sustainability in Kenya and beyond."
    />
    <section className="py-16">
      <div className="container">

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            className="bg-card rounded-2xl border border-border p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <Eye className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold">Our Vision</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              To lead the global transformation towards safer and more sustainable agriculture by pioneering innovative, eco-friendly chemical solutions that protect human health, enhance environmental well-being, and empower communities.
            </p>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            className="bg-card rounded-2xl border border-border p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <Target className="h-6 w-6 text-secondary" />
              <h2 className="text-2xl font-bold">Our Mission</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              To innovate and manufacture a diverse range of eco-friendly chemical products that reduce environmental pollution, protect human health, and promote sustainable agricultural practices.
            </p>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12 mt-24"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Core Values</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            The principles that guide every innovation, partnership, and decision we make.
          </p>
        </motion.div>
        <div className="grid gap-8 lg:grid-cols-3">
          {values.slice(0, 3).map((v, i) => (
            <motion.div
              key={v.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group bg-card border border-border rounded-2xl p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-all">
                <v.icon className="h-7 w-7 text-primary group-hover:text-white transition-colors" />
              </div>
              <h3 className="font-semibold text-xl mb-3">{v.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{v.desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid gap-8 lg:grid-cols-2 mt-8">
          {values.slice(3).map((v, i) => (
            <motion.div
              key={v.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group bg-card border border-border rounded-2xl p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="w-14 h-14 rounded-2xl bg-secondary/10 flex items-center justify-center mb-6 group-hover:bg-secondary group-hover:text-white transition-all">
                <v.icon className="h-7 w-7 text-secondary group-hover:text-white transition-colors" />
              </div>
              <h3 className="font-semibold text-xl mb-3">{v.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{v.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12 mt-24"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Becof Principles</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            The operational commitments that shape how we build, serve, and grow.
          </p>
        </motion.div>
        <div className="grid gap-8 lg:grid-cols-3">
          {principles.slice(0, 3).map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group bg-card border border-border rounded-2xl p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-all">
                <p.icon className="h-7 w-7 text-primary group-hover:text-white transition-colors" />
              </div>
              <h3 className="font-semibold text-xl mb-3">{p.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{p.desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid gap-8 lg:grid-cols-2 mt-8">
          {principles.slice(3).map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group bg-card border border-border rounded-2xl p-8 hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="w-14 h-14 rounded-2xl bg-secondary/10 flex items-center justify-center mb-6 group-hover:bg-secondary group-hover:text-white transition-all">
                <p.icon className="h-7 w-7 text-secondary group-hover:text-white transition-colors" />
              </div>
              <h3 className="font-semibold text-xl mb-3">{p.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{p.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Leadership Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-32"
        >
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Leadership Team
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              The minds and mission driving Becof’s transformation in sustainable agriculture.
            </p>
          </div>

          <div className="space-y-24 md:space-y-32">
            {founders.map((f, i) => (
              <FounderProfile key={f.name} founder={f} index={i} />
            ))}
          </div>

          {team.length > 0 && (
            <div className="mt-32">
              <div className="text-center mb-12">
                <h3 className="text-2xl md:text-3xl font-bold mb-3">The Team</h3>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                  The people turning Becof's research into products farmers can rely on.
                </p>
              </div>
              <TeamGrid members={team} />
            </div>
          )}
        </motion.div>

        {/* Company Timeline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-32"
        >
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Our Journey
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              From a final-year project to national stages — a timeline of purpose, growth, and transformation.
            </p>
          </div>

          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-1 bg-border hidden md:block" />

            {timeline.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="relative md:pl-16 mb-12"
              >
                <div className="hidden md:block absolute left-0 top-2 w-8 h-8 rounded-full bg-primary" />
                <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-lg transition">
                  <span className="text-sm text-secondary font-semibold">
                    {item.date}
                  </span>
                  <h3 className="text-lg font-semibold mt-2 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  </Layout>
);

export default About;
