export type PlaybookSlug =
  | "real-estate-closer"
  | "coaching-admissions"
  | "interior-b2b-closer";

export interface PlaybookDefinition {
  slug: PlaybookSlug;
  name: string;
  vertical: string;
  summary: string;
  pipelineName: string;
  stages: readonly { name: string; color: string }[];
  tags: readonly { name: string; color: string }[];
  quickReplies: readonly { title: string; contentText: string }[];
  draftFlow: {
    name: string;
    description: string;
    triggerType: "keyword";
    keywords: readonly string[];
    entryNodeKey: string;
    nodes: readonly {
      node_key: string;
      node_type: string;
      config: Record<string, unknown>;
    }[];
  };
  sampleLeads: readonly {
    name: string;
    phone: string;
    company: string;
    dealTitle: string;
    dealValueInr: number;
  }[];
}

export const PLAYBOOK_DEFINITIONS: readonly PlaybookDefinition[] = [
  {
    slug: "real-estate-closer",
    name: "Real Estate Closer",
    vertical: "Real Estate Agency",
    summary:
      "Qualify BHK & budget in one bubble, book site visits, and track deals through booking without paying extra per-bubble Meta fees.",
    pipelineName: "Real Estate Sales",
    stages: [
      { name: "New Enquiry", color: "#38BDF8" },
      { name: "Qualified", color: "#0EA5E9" },
      { name: "Site Visit Scheduled", color: "#F59E0B" },
      { name: "Visited", color: "#EAB308" },
      { name: "Negotiation", color: "#8B5CF6" },
      { name: "Booked / Lost", color: "#10B981" },
    ],
    tags: [
      { name: "Hot", color: "#EF4444" },
      { name: "Warm", color: "#F59E0B" },
      { name: "2BHK", color: "#3B82F6" },
      { name: "3BHK", color: "#6366F1" },
      { name: "Investor", color: "#10B981" },
      { name: "CTWA-Ad", color: "#0EA5E9" },
    ],
    quickReplies: [
      {
        title: "Single-Bubble Brochure + Visit Ask",
        contentText:
          "Thanks for reaching out! Configurations start from 2BHK & 3BHK with flexible payment plans. Reply with your preferred config + budget and when you'd like to schedule a site visit this week.",
      },
      {
        title: "Site Visit Confirmation",
        contentText:
          "Your site visit is confirmed! Our advisor will share the location pin 2 hours before your slot. Reply RESCHEDULE if you need another time.",
      },
      {
        title: "Post-Visit Follow-up",
        contentText:
          "Great hosting you at the site today! Let us know if you'd like the floor plan PDF, cost sheet breakdown, or a second family visit this weekend.",
      },
      {
        title: "Booking Token Checklist",
        contentText:
          "To hold your preferred unit, reply CONFIRM and we'll share the official developer booking form and allotment steps.",
      },
    ],
    draftFlow: {
      name: "BHK & Budget Qualifier (Draft)",
      description: "Interactive BHK/Budget picker that tags leads and routes them to a rep.",
      triggerType: "keyword",
      keywords: ["flat", "2bhk", "3bhk", "price", "brochure"],
      entryNodeKey: "ask_bhk",
      nodes: [
        {
          node_key: "ask_bhk",
          node_type: "send_buttons",
          config: {
            kind: "buttons",
            body: "Welcome! Which configuration are you exploring today?",
            buttons: [
              { id: "bhk_2", title: "2BHK" },
              { id: "bhk_3", title: "3BHK" },
              { id: "bhk_inv", title: "Investor" },
            ],
          },
        },
      ],
    },
    sampleLeads: [
      { name: "Aarav Mehta (Sample)", phone: "+919820000101", company: "Whitefield Enquiry", dealTitle: "3BHK Skyrise Tower B", dealValueInr: 12_500_000 },
      { name: "Priya Nair (Sample)", phone: "+919820000102", company: "CTWA Ad Lead", dealTitle: "2BHK Garden Wing", dealValueInr: 7_800_000 },
      { name: "Rohan Kapoor (Sample)", phone: "+919820000103", company: "Investor Group", dealTitle: "2x 2BHK Rental Pool", dealValueInr: 15_200_000 },
      { name: "Sneha Kulkarni (Sample)", phone: "+919820000104", company: "Walk-in Referral", dealTitle: "3BHK Corner Unit", dealValueInr: 13_900_000 },
      { name: "Vikram Joshi (Sample)", phone: "+919820000105", company: "Portal Lead", dealTitle: "2BHK Ready-to-Move", dealValueInr: 8_400_000 },
    ],
  },
  {
    slug: "coaching-admissions",
    name: "Coaching Admissions",
    vertical: "Coaching Institute",
    summary:
      "Convert demo enquiries into paid enrollments with consolidated single-bubble fee/syllabus replies and missed-demo nudges.",
    pipelineName: "Admissions Funnel",
    stages: [
      { name: "New Lead", color: "#38BDF8" },
      { name: "Syllabus Sent", color: "#0EA5E9" },
      { name: "Demo Scheduled", color: "#F59E0B" },
      { name: "Demo Attended", color: "#EAB308" },
      { name: "Fee Follow-up", color: "#8B5CF6" },
      { name: "Enrolled / Lost", color: "#10B981" },
    ],
    tags: [
      { name: "Demo-Booked", color: "#3B82F6" },
      { name: "Scholarship", color: "#10B981" },
      { name: "Working-Pro", color: "#6366F1" },
      { name: "Student", color: "#F59E0B" },
      { name: "CTWA-Ad", color: "#0EA5E9" },
    ],
    quickReplies: [
      {
        title: "Syllabus + Fee Summary",
        contentText:
          "Here is our batch overview: weekend & weekday live cohorts with recorded backups and flexible installment options. Reply DEMO with your preferred batch time to reserve a free class seat.",
      },
      {
        title: "Demo Batch Confirmation",
        contentText:
          "Your demo seat is confirmed! Join link and prep checklist will arrive 30 minutes before class starts. Reply RESCHEDULE to switch batches.",
      },
      {
        title: "Missed Demo Follow-up",
        contentText:
          "Sorry we missed you in today's demo session! Reply REPLAY for the summary notes or tell us which day works better for a quick 10-minute counsellor call.",
      },
      {
        title: "Admission Seat Confirmation",
        contentText:
          "To lock your seat for the upcoming cohort, reply ENROLL and our admissions desk will share the registration link and fee receipt steps.",
      },
    ],
    draftFlow: {
      name: "Course & Demo Batch Picker (Draft)",
      description: "Qualifies student vs working professional and captures preferred demo batch.",
      triggerType: "keyword",
      keywords: ["course", "fees", "syllabus", "demo", "batch"],
      entryNodeKey: "ask_batch",
      nodes: [
        {
          node_key: "ask_batch",
          node_type: "send_buttons",
          config: {
            kind: "buttons",
            body: "Hi! Which demo batch would you like to reserve?",
            buttons: [
              { id: "batch_wkday", title: "Weekday Eve" },
              { id: "batch_wkend", title: "Weekend AM" },
              { id: "batch_call", title: "Counsellor Call" },
            ],
          },
        },
      ],
    },
    sampleLeads: [
      { name: "Ananya Verma (Sample)", phone: "+919820000201", company: "B.Tech Final Yr", dealTitle: "Full-Stack Cohort Q1", dealValueInr: 45_000 },
      { name: "Karan Gill (Sample)", phone: "+919820000202", company: "Working Pro", dealTitle: "Data Analytics Weekend", dealValueInr: 62_000 },
      { name: "Ishita Rao (Sample)", phone: "+919820000203", company: "Scholarship Lead", dealTitle: "NEET Foundation Batch", dealValueInr: 85_000 },
      { name: "Siddharth Das (Sample)", phone: "+919820000204", company: "CTWA Ad Lead", dealTitle: "IELTS Fast-Track", dealValueInr: 18_500 },
      { name: "Meera Iyer (Sample)", phone: "+919820000205", company: "Referral", dealTitle: "CAT Intensive Batch", dealValueInr: 54_000 },
    ],
  },
  {
    slug: "interior-b2b-closer",
    name: "Interior & High-Ticket B2B Closer",
    vertical: "Interior Design / High-Ticket B2B",
    summary:
      "Capture project scope, floor area, and budget tier fast, keeping quotes moving before 48-hour deal stalls.",
    pipelineName: "High-Ticket Proposals",
    stages: [
      { name: "New Inquiry", color: "#38BDF8" },
      { name: "Requirement Captured", color: "#0EA5E9" },
      { name: "Site/Call Scheduled", color: "#F59E0B" },
      { name: "Quote Sent", color: "#EAB308" },
      { name: "Negotiation", color: "#8B5CF6" },
      { name: "Won / Lost", color: "#10B981" },
    ],
    tags: [
      { name: "High-Budget", color: "#10B981" },
      { name: "Turnkey", color: "#6366F1" },
      { name: "Commercial", color: "#3B82F6" },
      { name: "CTWA-Ad", color: "#0EA5E9" },
    ],
    quickReplies: [
      {
        title: "Scope & Budget Intake",
        contentText:
          "Thanks for contacting our studio! Share your city, approximate carpet area (sq. ft.), possession timeline, and rough budget range so we can assign the right lead designer.",
      },
      {
        title: "Discovery Call Confirmation",
        contentText:
          "Your discovery consultation is booked! Feel free to send your floor plan PDF or inspiration photos right here ahead of our call.",
      },
      {
        title: "Quote Follow-up",
        contentText:
          "Checking in on the turnkey estimate we shared. Reply CALL if you'd like to review material options or phase-wise payment milestones.",
      },
      {
        title: "Retainer Kickoff",
        contentText:
          "Excited to kick off! Reply START and we'll send the design retainer schedule and site measurement checklist.",
      },
    ],
    draftFlow: {
      name: "Project Scope Picker (Draft)",
      description: "Qualifies residential turnkey vs commercial interiors in one step.",
      triggerType: "keyword",
      keywords: ["interior", "quote", "renovation", "office", "turnkey"],
      entryNodeKey: "ask_scope",
      nodes: [
        {
          node_key: "ask_scope",
          node_type: "send_buttons",
          config: {
            kind: "buttons",
            body: "Welcome! What kind of project are you planning?",
            buttons: [
              { id: "scope_home", title: "Home Turnkey" },
              { id: "scope_office", title: "Commercial Office" },
              { id: "scope_consult", title: "Design Consult" },
            ],
          },
        },
      ],
    },
    sampleLeads: [
      { name: "Devansh Malhotra (Sample)", phone: "+919820000301", company: "Indiranagar Villa", dealTitle: "Full Home Turnkey 2,400 sqft", dealValueInr: 2_800_000 },
      { name: "Neha Bansal (Sample)", phone: "+919820000302", company: "Vertex FinOps", dealTitle: "Office Fit-out 40 seats", dealValueInr: 4_500_000 },
      { name: "Arjun Shetty (Sample)", phone: "+919820000303", company: "CTWA Ad Lead", dealTitle: "3BHK Modular + Living", dealValueInr: 1_150_000 },
      { name: "Pooja Chawla (Sample)", phone: "+919820000304", company: "Architect Ref", dealTitle: "Boutique Cafe Fit-out", dealValueInr: 1_900_000 },
      { name: "Ritesh Agarwal (Sample)", phone: "+919820000305", company: "Repeat Client", dealTitle: "Penthouse Refresh", dealValueInr: 3_200_000 },
    ],
  },
] as const;

export function getPlaybookBySlug(slug: string): PlaybookDefinition | undefined {
  return PLAYBOOK_DEFINITIONS.find((p) => p.slug === slug);
}
