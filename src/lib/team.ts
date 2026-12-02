// People shown on the About page.
//
// founders → featured, full-width profiles (short summary + "Read more").
// team     → compact card grid; clicking a card opens the full bio.
//            The Team grid stays hidden until this list has someone in it.
//
// To add a new team member: put their photo in public/images/ and add an
// entry to `team` below. Keep `summary` to one sentence.

export type PersonLink = { label: string; href: string };

export type Founder = {
  name: string;
  role: string;
  image: string;
  /** Always visible: two short paragraphs. */
  summary: string[];
  /** Shown after "Read more". */
  more: string[];
  highlights: string[];
  links: PersonLink[];
};

export type TeamMember = {
  name: string;
  role: string;
  image: string;
  /** One sentence shown on the card. */
  summary: string;
  /** Full bio shown in the pop-up. */
  bio: string[];
  links?: PersonLink[];
};

export const founders: Founder[] = [
  {
    name: "Benjamin Baya",
    role: "Co-Founder & Chief Executive Officer",
    image: "/images/benjamin-baya-portrait.jpg",
    summary: [
      "Benjamin grew up in Kilifi, on Kenya's coast, and started Becof with a simple conviction: the food on our tables should never cost the health of the people who grow it, or the land it grows on.",
      "A chemical engineer from the Technical University of Kenya and a trained full-stack software engineer, he leads Becof's strategy and built its digital platform himself.",
    ],
    more: [
      "Becof began as his final-year project, built around one question: could the synthetic chemicals used on farms, which poison people and the environment, be replaced with safer organic alternatives?",
      "In December 2023 he pitched Becof at Kenya Innovation Week and won the Presidential Innovation Challenge & Award 2023–2024, issued by the Kenya National Innovation Agency (KeNIA), where he was named Top Innovator for Kilifi County and the company received a KES 500,000 enterprise grant.",
      "In 2025 he was named a Jim Leech Mastercard Foundation Fellow on Entrepreneurship at Queen's University, one of 60 fellows chosen from more than 5,500 applicants across Africa, and went on to serve on the Fellowship's mentor and ambassador team.",
    ],
    highlights: [
      "Presidential Innovation Challenge & Award 2023–2024, KeNIA",
      "Top Innovator, Kilifi County (2023)",
      "Jim Leech Mastercard Foundation Fellow, Queen's University (2025)",
      "B.Eng. Chemical Engineering, Technical University of Kenya",
    ],
    links: [
      { label: "benjaminbaya.com", href: "https://benjaminbaya.com" },
      { label: "LinkedIn", href: "https://linkedin.com/in/b3njaminbaya" },
    ],
  },
  {
    name: "Andrew Omwenga",
    role: "Co-Founder & Chief Operating Officer",
    image: "/images/andrew-omwenga.jpeg",
    summary: [
      "Andrew is a chemical engineering graduate and co-founder of Becof. As Chief Operating Officer he leads production planning and operations, turning formulations into finished products ready for farmers.",
      "In 2025 he presented Becof at the Tony Elumelu Foundation Entrepreneurship Programme, securing USD 5,000 in seed funding for the company.",
    ],
    more: [
      "He has worked on Becof's product research and formulation from the start, and has been a director and shareholder of Becof Organic Chemicals Limited since its incorporation in November 2024.",
    ],
    highlights: [
      "Tony Elumelu Foundation Entrepreneurship Programme (2025)",
      "USD 5,000 seed funding secured for Becof",
      "Leads production planning and operations",
      "Chemical engineering graduate",
    ],
    links: [],
  },
];

export const team: TeamMember[] = [];
