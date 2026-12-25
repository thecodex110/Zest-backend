export interface JourneyStage {
  id: number;
  stepNumber: string;
  label: string;
  headline: string;
  summary: string;
  engineEvent: string;
  engineOutput: string;
  badge: string;
  unread: boolean;
  assignee: string;
  tags: readonly string[];
  pipelineStage: "New enquiry" | "Qualified" | "Visit scheduled";
  pipelineValueInr: number;
  followUpStatus: string;
  followUpReady: boolean;
  inboxMessages: readonly {
    id: string;
    sender: "customer" | "agent" | "note";
    text: string;
    time: string;
  }[];
  suggestedReply: string;
}

export const HERO_CUSTOMER = {
  name: "Rohan Kulkarni",
  company: "Crestline Homes",
  phone: "+91 98XXX XX214",
  city: "Bengaluru",
  interest: "Saturday 11 AM walkthrough",
} as const;

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    id: 0,
    stepNumber: "01",
    label: "Incoming message",
    headline: "New customer message arrives in your inbox",
    summary:
      "Rohan Kulkarni sends a WhatsApp message asking about a Saturday walkthrough. Your whole team can see it right away.",
    engineEvent: "New customer message received",
    engineOutput: "Reply window open (24h)",
    badge: "1 New Message",
    unread: true,
    assignee: "Needs an owner",
    tags: ["Site Visit"],
    pipelineStage: "New enquiry",
    pipelineValueInr: 48000,
    followUpStatus: "Waiting for team response",
    followUpReady: false,
    inboxMessages: [
      {
        id: "j1",
        sender: "customer",
        text: "Hi, is Saturday 11 AM open for a walkthrough at Crestline Block B?",
        time: "10:14 AM",
      },
    ],
    suggestedReply:
      "Hi Rohan! Yes, Saturday 11 AM is available. Would you like me to reserve that slot for you?",
  },
  {
    id: 1,
    stepNumber: "02",
    label: "Assigned to team",
    headline: "Routed to the right person with a private note",
    summary:
      "Ananya Sharma takes ownership, adds a private team note the customer never sees, and sends a clear reply.",
    engineEvent: "Assigned to Ananya Sharma",
    engineOutput: "Team reply sent",
    badge: "Assigned · Ananya",
    unread: false,
    assignee: "Ananya Sharma",
    tags: ["Site Visit", "Bengaluru"],
    pipelineStage: "New enquiry",
    pipelineValueInr: 48000,
    followUpStatus: "23h left in reply window",
    followUpReady: false,
    inboxMessages: [
      {
        id: "j1",
        sender: "customer",
        text: "Hi, is Saturday 11 AM open for a walkthrough at Crestline Block B?",
        time: "10:14 AM",
      },
      {
        id: "j2",
        sender: "note",
        text: "Team note: Ananya handles weekend visits in East Bengaluru.",
        time: "10:15 AM",
      },
      {
        id: "j3",
        sender: "agent",
        text: "Hi Rohan! Yes, Saturday 11 AM is open. Should I reserve that slot for you?",
        time: "10:16 AM",
      },
    ],
    suggestedReply:
      "Great! I have marked Saturday 11 AM under your name and can share the gate pin now.",
  },
  {
    id: 2,
    stepNumber: "03",
    label: "Customer details",
    headline: "Customer information stays saved beside the chat",
    summary:
      "Phone details, location tags, and conversation history stay together so anyone on the team knows the full story.",
    engineEvent: "Customer details updated",
    engineOutput: "Profile organized",
    badge: "Profile Synced",
    unread: false,
    assignee: "Ananya Sharma",
    tags: ["Site Visit", "Bengaluru", "Priority"],
    pipelineStage: "Qualified",
    pipelineValueInr: 48000,
    followUpStatus: "Customer confirmed visit slot",
    followUpReady: false,
    inboxMessages: [
      {
        id: "j1",
        sender: "customer",
        text: "Hi, is Saturday 11 AM open for a walkthrough at Crestline Block B?",
        time: "10:14 AM",
      },
      {
        id: "j3",
        sender: "agent",
        text: "Hi Rohan! Yes, Saturday 11 AM is open. Should I reserve that slot for you?",
        time: "10:16 AM",
      },
      {
        id: "j4",
        sender: "customer",
        text: "Yes please confirm 11 AM and send the parking entrance directions.",
        time: "10:17 AM",
      },
    ],
    suggestedReply:
      "Confirmed for Saturday 11 AM, Rohan. Sending the Crestline Block B East Gate map now.",
  },
  {
    id: 3,
    stepNumber: "04",
    label: "Sales pipeline",
    headline: "Opportunity moves forward cleanly on your board",
    summary:
      "Rohan's request updates to a Qualified deal with a clear stage total—no separate spreadsheet needed.",
    engineEvent: "Automatic action completed",
    engineOutput: "Deal moved to Qualified",
    badge: "Qualified Deal",
    unread: false,
    assignee: "Ananya Sharma",
    tags: ["Site Visit", "Bengaluru", "Priority"],
    pipelineStage: "Qualified",
    pipelineValueInr: 120000,
    followUpStatus: "Deal stage updated",
    followUpReady: false,
    inboxMessages: [
      {
        id: "j3",
        sender: "agent",
        text: "Hi Rohan! Yes, Saturday 11 AM is open. Should I reserve that slot for you?",
        time: "10:16 AM",
      },
      {
        id: "j4",
        sender: "customer",
        text: "Yes please confirm 11 AM and send the parking entrance directions.",
        time: "10:17 AM",
      },
    ],
    suggestedReply:
      "Confirmed for Saturday 11 AM, Rohan. Sending the Crestline Block B East Gate map now.",
  },
  {
    id: 4,
    stepNumber: "05",
    label: "Follow-up ready",
    headline: "Follow-up reminder queued with customer permission",
    summary:
      "Zest checks if the message can be sent and schedules a clear Saturday morning reminder for Ananya to send or review.",
    engineEvent: "Checked reply window & permission",
    engineOutput: "Follow-up ready",
    badge: "Follow-up Ready",
    unread: false,
    assignee: "Ananya Sharma",
    tags: ["Site Visit", "Bengaluru", "Priority"],
    pipelineStage: "Visit scheduled",
    pipelineValueInr: 120000,
    followUpStatus: "Follow-up prepared · Permission verified",
    followUpReady: true,
    inboxMessages: [
      {
        id: "j5",
        sender: "agent",
        text: "All confirmed for Saturday at 11 AM, Rohan. Here is the parking location and brochure.",
        time: "10:18 AM",
      },
    ],
    suggestedReply:
      "Reminder draft: Looking forward to seeing you at 11 AM today! Call if you need directions.",
  },
] as const;

export const STORY_CHAPTERS = [
  {
    id: "connect",
    stepNumber: "01",
    eyebrow: "Shared inbox",
    headline: "All your messages. One place.",
    copy: "Stop sharing one unlocked phone across your office. Every customer enquiry lands in a team inbox with clear ownership and private notes.",
  },
  {
    id: "organize",
    stepNumber: "02",
    eyebrow: "Customer management",
    headline: "Know every customer.",
    copy: "See contact details, conversation history, tags, and customer preferences right beside every chat so anyone can help without repeating questions.",
  },
  {
    id: "convert",
    stepNumber: "03",
    eyebrow: "Sales pipeline",
    headline: "Never lose track of a deal.",
    copy: "Organize enquiries across clear deal stages—from new questions to scheduled visits and closed orders—with zero messy spreadsheets.",
  },
  {
    id: "automate",
    stepNumber: "04",
    eyebrow: "Automation",
    headline: "Less manual work. More time for customers.",
    copy: "Assign new chats automatically, choose what happens next based on reply windows, and keep follow-ups compliant with customer consent.",
  },
] as const;

export interface IndustryShowcase {
  slug: string;
  label: string;
  headline: string;
  description: string;
  customerName: string;
  customerContext: string;
  customerTag: string;
  sampleQuestion: string;
  sampleReply: string;
  outcomeLabel: string;
  ctaLabel: string;
  visualType: "property" | "admissions" | "agency" | "orders" | "appointments";
  visualRows: readonly { title: string; meta: string; status: string }[];
  steps: readonly { title: string; note: string }[];
}

export const INDUSTRY_SHOWCASES: readonly IndustryShowcase[] = [
  {
    slug: "real-estate",
    label: "Real estate",
    headline: "Keep property enquiries and buyer conversations organized.",
    description:
      "Send incoming buyer questions to the right local advisor right away, keep project notes beside the chat, and prepare weekend visit follow-ups cleanly.",
    customerName: "Rohan Kulkarni",
    customerContext: "3BHK Whitefield · Weekend visit",
    customerTag: "Site Visit",
    sampleQuestion: "Can I visit the property this weekend?",
    sampleReply: "Yes! Saturday 11 AM is open. I have assigned Ananya to share the gate location.",
    outcomeLabel: "Weekend visit discussed & follow-up prepared",
    ctaLabel: "See real estate workflow",
    visualType: "property",
    visualRows: [
      { title: "Saturday 11:00 AM · Crestline 3BHK", meta: "Advisor: Ananya S.", status: "Visit discussed" },
      { title: "Preference saved · East Gate access", meta: "3BHK buyer note", status: "Profile updated" },
    ],
    steps: [
      { title: "Property enquiry received", note: "Customer asks to visit this weekend" },
      { title: "Salesperson assigned", note: "Ananya takes ownership in Inbox" },
      { title: "Site visit discussed", note: "Notes and timings stay beside chat" },
      { title: "Follow-up prepared", note: "Next check-in ready for your team" },
    ],
  },
  {
    slug: "coaching",
    label: "Coaching institutes",
    headline: "Manage admission enquiries without losing track of students and parents.",
    description:
      "Keep fee questions, batch timings, student details, and counsellor follow-ups organized in one shared team workspace during admission season.",
    customerName: "Meera Nair",
    customerContext: "Parent · Evening foundation batch",
    customerTag: "Admissions",
    sampleQuestion: "Can you share the course fees and batch timings?",
    sampleReply: "Our evening batch starts Monday at 6 PM. Vikram has shared the fee details here.",
    outcomeLabel: "Course details shared & admission follow-up prepared",
    ctaLabel: "See coaching institute setup",
    visualType: "admissions",
    visualRows: [
      { title: "Foundation Batch · Evening 6 PM", meta: "Counsellor: Vikram R.", status: "Info shared" },
      { title: "Student grade saved · Class 11–12", meta: "Fee summary sent", status: "Follow-up ready" },
    ],
    steps: [
      { title: "Course enquiry received", note: "Parent asks for fees & batch timings" },
      { title: "Counsellor assigned", note: "Vikram picks up the chat clearly" },
      { title: "Course info shared", note: "Evening batch details noted on file" },
      { title: "Admission follow-up prepared", note: "Next check-in queued cleanly" },
    ],
  },
  {
    slug: "agencies",
    label: "Marketing agencies",
    headline: "Keep client enquiries and sales conversations organized.",
    description:
      "Give account managers and new-business leads a clear view of incoming campaign enquiries, opportunity stages, and timely next steps.",
    customerName: "Vikram Menon",
    customerContext: "Skincare brand · New campaign enquiry",
    customerTag: "New Opportunity",
    sampleQuestion: "Can we discuss a marketing campaign for our business?",
    sampleReply: "Glad to help! Kabir has noted your launch goals and shared Friday call options.",
    outcomeLabel: "Opportunity organized & next action prepared",
    ctaLabel: "See agency workflow",
    visualType: "agency",
    visualRows: [
      { title: "Launch Campaign · Qualified Deal", meta: "Account Manager: Kabir V.", status: "Tracked on board" },
      { title: "Private brief notes saved", meta: "Goals & timeline added", status: "Next action ready" },
    ],
    steps: [
      { title: "Client enquiry received", note: "Business asks about a new campaign" },
      { title: "Account manager assigned", note: "Kabir leads the conversation" },
      { title: "Sales opportunity organized", note: "Deal stage & value updated on board" },
      { title: "Next action prepared", note: "Discovery follow-up ready to send" },
    ],
  },
  {
    slug: "ecommerce",
    label: "E-commerce",
    headline: "Help customers find answers without losing track of conversations.",
    description:
      "Answer product size and dispatch questions directly in one shared inbox, save customer preferences on their profile, and prepare helpful follow-ups.",
    customerName: "Neha Kapoor",
    customerContext: "Online buyer · Apparel sizing check",
    customerTag: "Product Question",
    sampleQuestion: "Is this product available in my size?",
    sampleReply: "Hi Neha! Medium and Large are ready to ship today. Updated your preference note.",
    outcomeLabel: "Product question answered & customer profile updated",
    ctaLabel: "See online store setup",
    visualType: "orders",
    visualRows: [
      { title: "Sizing & stock reply · Size M", meta: "Answered by Support Team", status: "Customer updated" },
      { title: "Size preference saved · Jacket M", meta: "Saved for next chat", status: "Follow-up ready" },
    ],
    steps: [
      { title: "Product enquiry received", note: "Buyer asks if their size is available" },
      { title: "Support team responds", note: "Fast team answer inside 24h window" },
      { title: "Customer info updated", note: "Size note saved on customer record" },
      { title: "Follow-up prepared", note: "Helpful check-in ready if needed" },
    ],
  },
  {
    slug: "local-businesses",
    label: "Local businesses",
    headline: "Keep customer requests and everyday communication together.",
    description:
      "Help clinics, salons, and local studios answer slot requests calmly, assign a team member, and keep customer visit notes together.",
    customerName: "Priya Deshmukh",
    customerContext: "Indiranagar Clinic · Regular customer",
    customerTag: "Appointment Enquiry",
    sampleQuestion: "Do you have an appointment available tomorrow?",
    sampleReply: "Yes Priya, tomorrow at 5:30 PM is open. Asha has updated your request.",
    outcomeLabel: "Appointment request discussed & follow-up ready",
    ctaLabel: "See local business setup",
    visualType: "appointments",
    visualRows: [
      { title: "Appointment Request · Tomorrow 5:30 PM", meta: "Team member: Asha K.", status: "Discussed in chat" },
      { title: "Evening visit preference noted", meta: "History kept beside chat", status: "Follow-up ready" },
    ],
    steps: [
      { title: "Customer enquiry received", note: "Customer asks about tomorrow" },
      { title: "Team member assigned", note: "Asha handles daily front-desk chat" },
      { title: "Appointment discussed", note: "Preferred time noted beside profile" },
      { title: "Follow-up prepared", note: "Gentle reminder ready for team review" },
    ],
  },
] as const;

export const VERIFIED_FAQS = [
  {
    id: "waba-account",
    question: "Do I need a WhatsApp Business account before I start exploring?",
    answer:
      "Yes, live customer messaging requires connecting an official WhatsApp Business account through Meta. Before connecting your number, you can explore the workspace tour, organize contacts, and test workflows freely.",
  },
  {
    id: "meta-pricing",
    question: "How does WhatsApp message billing work, and are Meta charges included?",
    answer:
      "Your Zest subscription covers your team workspace software. Effective July 1, 2025, Meta charges businesses directly per delivered template message (Marketing, Utility, or Authentication) based on the customer's country. Replies inside an active 24-hour customer service window and eligible Click-to-WhatsApp Ad entry windows follow Meta's rules. Zest adds zero markup on WhatsApp messaging fees.",
  },
  {
    id: "optin-window",
    question: "How do customer permission and the 24-hour reply window work?",
    answer:
      "You should only message customers who have clearly given permission (opt-in) to hear from your business. Whenever a customer messages you, a 24-hour reply window opens where you can chat freely. Once 24 hours pass, Zest switches you to approved WhatsApp message templates so your account stays protected.",
  },
  {
    id: "existing-number",
    question: "Can I use my existing business phone number?",
    answer:
      "Yes. You can connect a fresh business number in Meta or move an existing WhatsApp Business number onto the official Cloud API by following our step-by-step setup guide.",
  },
  {
    id: "optional-ai",
    question: "Do I have to pay for AI or use AI replies?",
    answer:
      "No. Shared inbox, customer profiles, sales pipelines, campaigns, and automatic follow-ups all work completely without AI. If you want optional reply suggestions, you can connect your own AI account (like OpenAI or Anthropic) inside Settings.",
  },
  {
    id: "team-collab",
    question: "Can my whole team reply from the same WhatsApp number?",
    answer:
      "Yes. Invite salespeople, support staff, and managers with clear permission levels (Owner, Admin, Agent, Viewer), assign chats to specific teammates, and leave private internal notes customers never see.",
  },
  {
    id: "data-cancellation",
    question: "How is my customer data protected, and can I cancel anytime?",
    answer:
      "Your customer list, chats, and credentials stay encrypted inside your dedicated workspace database. Early-access validation does not charge live cards yet; when paid plans go live, you can export your contacts via CSV and cancel before renewal anytime.",
  },
] as const;
