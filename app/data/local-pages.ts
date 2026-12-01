/**
 * City landing pages: /library-software/<city>, /gym-software/<city>, /coaching-software/<city>.
 *
 * Honesty rule (same as guides.ts): never claim customers, reviews or numbers we don't have.
 * City context must be common knowledge (e.g. Kota is a coaching hub), and every page must
 * carry its own intro and FAQ, not just a swapped city name.
 */

export type LocalKind = "library" | "gym" | "coaching";

export interface LocalPage {
  kind: LocalKind;
  city: string; // display name
  slug: string; // URL segment
  state: string;
  intro: string; // unique, 2 to 3 sentences about this city and this kind of business
  faqs: { q: string; a: string }[];
}

export const kindInfo: Record<LocalKind, {
  path: string;
  title: (city: string) => string;
  metaTitle: (city: string) => string;
  description: (city: string) => string;
  people: string;
  place: string;
  placePlural: string;
  example: string; // fee plan example
  points: { title: string; text: string }[];
  guides: { slug: string; title: string }[];
}> = {
  library: {
    path: "library-software",
    title: city => `Library and study room management software in ${city}`,
    metaTitle: city => `Library Management Software in ${city}, Free | MemberBook`,
    description: city => `Free software for self-study libraries and reading rooms in ${city}. We load your students, seats and due dates for you, and send WhatsApp fee reminders with a UPI pay link.`,
    people: "students",
    place: "library",
    placePlural: "libraries and study rooms",
    example: "Full day ₹800, half day ₹500",
    points: [
      { title: "Seats and shifts in one list", text: "See which seat each student has, their shift, and when their fee is due, without flipping through the register." },
      { title: "Fee reminders on WhatsApp", text: "Each student gets a reminder before the due date with a UPI pay link. The money goes to your own UPI ID." },
      { title: "We set it up for you", text: "Send photos of your register or your Excel sheet. We load every student, seat and due date, free." },
    ],
    guides: [
      { slug: "self-study-library-fee-collection", title: "How to collect fees in a self-study library" },
      { slug: "library-seat-management-software", title: "Library seat management software" },
    ],
  },
  gym: {
    path: "gym-software",
    title: city => `Gym management software in ${city}`,
    metaTitle: city => `Gym Management Software in ${city}, Free | MemberBook`,
    description: city => `Free gym software for ${city}: members, plans and renewals in one place, WhatsApp renewal reminders with a UPI pay link, and free setup from your register.`,
    people: "members",
    place: "gym",
    placePlural: "gyms and fitness studios",
    example: "Monthly ₹1,000, quarterly ₹2,700",
    points: [
      { title: "Every renewal on one screen", text: "Each morning you see whose membership ends this week and who is already overdue." },
      { title: "Renewal reminders on WhatsApp", text: "Members get a WhatsApp reminder with a UPI pay link to your own UPI ID, so the money comes straight to you." },
      { title: "We set it up for you", text: "Send photos of your register or your Excel sheet. We load every member, plan and due date, free." },
    ],
    guides: [
      { slug: "gym-fee-reminder-message", title: "Gym fee reminder message templates" },
      { slug: "free-vs-paid-gym-software-india", title: "Free vs paid gym software in India" },
    ],
  },
  coaching: {
    path: "coaching-software",
    title: city => `Coaching class fee management software in ${city}`,
    metaTitle: city => `Coaching Fee Management Software in ${city}, Free | MemberBook`,
    description: city => `Free fee management for coaching classes and tuition centres in ${city}. Track every student's monthly or instalment fee, send WhatsApp reminders with a UPI pay link, and get free setup.`,
    people: "students",
    place: "coaching centre",
    placePlural: "coaching classes and tuition centres",
    example: "Monthly ₹1,500, or 3 instalments of ₹6,000",
    points: [
      { title: "Every student's fee status", text: "Students grouped by batch, with who has paid, who is due this week and who is overdue, for monthly fees or instalments." },
      { title: "Fee reminders on WhatsApp", text: "Students or parents get a polite reminder with a UPI pay link. The money goes to your own UPI ID." },
      { title: "We set it up for you", text: "Send photos of your fee register or your Excel sheet. We load every student, batch and due date, free." },
    ],
    guides: [
      { slug: "coaching-class-fee-management-software", title: "Coaching class fee management software" },
      { slug: "tuition-fee-reminder-message", title: "Tuition fee reminder message templates" },
    ],
  },
};

export const localPages: LocalPage[] = [
  {
    kind: "library", city: "Patna", slug: "patna", state: "Bihar",
    intro: "Patna has hundreds of self-study libraries where students preparing for BPSC, SSC, railway and banking exams rent a seat by the month. Most owners still keep fees in a register and chase payments one WhatsApp at a time.",
    faqs: [
      { q: "Can I manage full-day and half-day shifts?", a: "Yes. Make one plan per shift, for example full day and half day, and give each student a seat number. You see every seat and every due date in one list." },
      { q: "My register is in Hindi. Can you still load it?", a: "Yes. Send clear photos of each page and we type it in for you, including names written in Hindi." },
    ],
  },
  {
    kind: "library", city: "Delhi", slug: "delhi", state: "Delhi",
    intro: "From Mukherjee Nagar to Laxmi Nagar, Delhi's study libraries fill up with UPSC and SSC aspirants who pay monthly and move around a lot. Keeping track of who renewed and who left is the hard part.",
    faqs: [
      { q: "Students change seats and shifts often. Is that easy to update?", a: "Yes. Change the seat or plan on the student's page. Their next due date and reminder follow the new plan." },
      { q: "Can students pay online?", a: "Each reminder carries a UPI pay link to your own UPI ID. The student pays from any UPI app and you mark it paid." },
    ],
  },
  {
    kind: "library", city: "Lucknow", slug: "lucknow", state: "Uttar Pradesh",
    intro: "Lucknow's self-study libraries in areas like Aliganj, Kapoorthala and Indira Nagar serve students preparing for UPSSSC, UP Police and other exams. Monthly seat fees are small, so chasing each one by hand eats a lot of time.",
    faqs: [
      { q: "Is it really free?", a: "Yes. The app is free. Automatic WhatsApp reminders come with the optional Autopilot plan: 14 days free, then ₹199 a month." },
      { q: "Do I need a computer?", a: "No. MemberBook works on your phone's browser. You can add it to your home screen like an app." },
    ],
  },
  {
    kind: "library", city: "Jaipur", slug: "jaipur", state: "Rajasthan",
    intro: "Jaipur's study libraries, many of them near Gopalpura, Mansarovar and Lal Kothi, are full of RAS, REET and Patwari aspirants. Owners juggle seat bookings, shifts and monthly fees across a few hundred students.",
    faqs: [
      { q: "Can I see which seats are free?", a: "Yes. Every student has a seat number, so you can see at a glance which seats are taken and which are free." },
      { q: "How long does setup take?", a: "Send us your register on WhatsApp and we usually load it within a working day." },
    ],
  },
  {
    kind: "library", city: "Indore", slug: "indore", state: "Madhya Pradesh",
    intro: "Indore's library and reading-room boom around Bhawarkuan and Vijay Nagar is driven by MPPSC and other exam aspirants. With students on different shifts and joining dates, fee dates are spread across the whole month.",
    faqs: [
      { q: "Students join on different dates. Does the app handle that?", a: "Yes. Each student's due date follows their own joining date and plan, and you see who is due each day." },
      { q: "Can I send receipts?", a: "Yes. You can share a payment receipt on WhatsApp when you record a fee." },
    ],
  },
  {
    kind: "library", city: "Prayagraj", slug: "prayagraj", state: "Uttar Pradesh",
    intro: "Prayagraj has long been a centre for competitive exam preparation, and self-study libraries around Civil Lines, Katra and Salori are part of daily life for aspirants. Owners often run more than one hall.",
    faqs: [
      { q: "I run two library branches. Can I manage both?", a: "Yes. Create one workspace per branch and switch between them from the same login." },
      { q: "What if a student stops coming?", a: "Mark them inactive. They stop getting reminders and drop off your due list, and their history stays saved." },
    ],
  },
  {
    kind: "gym", city: "Mumbai", slug: "mumbai", state: "Maharashtra",
    intro: "Mumbai gyms deal with members on monthly, quarterly and yearly plans, many of whom renew late. With hundreds of members, a renewal list on paper or in Excel goes out of date within a week.",
    faqs: [
      { q: "Can I add personal training packages?", a: "Yes. Make a plan for each package, and it gets its own price, duration and renewal date." },
      { q: "Will reminders come from my number?", a: "By default they come from the MemberBook WhatsApp number with your gym's name in the message. Sending from your own number is coming soon." },
    ],
  },
  {
    kind: "gym", city: "Pune", slug: "pune", state: "Maharashtra",
    intro: "Pune's gyms, from big fitness studios in Baner and Wakad to neighbourhood gyms in Kothrud and Hadapsar, run on renewals. Every member who forgets to renew is lost revenue.",
    faqs: [
      { q: "Can I see who has not renewed?", a: "Yes. Collections shows everyone overdue and everyone due in the next few days, with a tap to remind each of them." },
      { q: "Can MemberBook record check-ins?", a: "Yes. There's a simple self check-in link members can open at the front desk." },
    ],
  },
  {
    kind: "gym", city: "Hyderabad", slug: "hyderabad", state: "Telangana",
    intro: "Hyderabad's gyms in Kukatpally, Madhapur, Ameerpet and beyond see members join on any day of the month. That spreads renewals across every day, which is hard to track in a register.",
    faqs: [
      { q: "Can reminders go in Telugu?", a: "Reminders currently go in English with the member's name, amount and pay link. Write to us if you need another language." },
      { q: "Is my members' data safe?", a: "Each gym's data is kept separate and only you and the staff you add can see it." },
    ],
  },
  {
    kind: "gym", city: "Delhi", slug: "delhi", state: "Delhi",
    intro: "Delhi gyms run on a mix of monthly cash, UPI payments and long plans. Owners want one place that shows who has paid and whose plan ends this week.",
    faqs: [
      { q: "Can I record cash and UPI payments?", a: "Yes. Record any payment with its mode. UPI payments made from a reminder link go straight to your UPI ID." },
      { q: "Can my staff use it?", a: "Yes. Add staff to your gym so they can record payments and members, while you keep owner controls." },
    ],
  },
  {
    kind: "coaching", city: "Kota", slug: "kota", state: "Rajasthan",
    intro: "Kota is India's best-known coaching hub, and alongside the big institutes there are many smaller classes and tutors with batches of 20 to 200 students. Fees are often paid in instalments, and missed instalments are easy to lose track of.",
    faqs: [
      { q: "Can I track instalments?", a: "Yes. Record each instalment as it comes in and set the next due date, so the next reminder goes out on time." },
      { q: "Can reminders go to parents?", a: "Yes. Save the parent's WhatsApp number as the contact number and reminders go to them." },
    ],
  },
  {
    kind: "coaching", city: "Patna", slug: "patna", state: "Bihar",
    intro: "Patna's coaching classes, from Boring Road to Musallahpur Hat, teach thousands of students for board, JEE, NEET and government exams. Most collect monthly fees and keep track in a notebook.",
    faqs: [
      { q: "I have many batches. Can I see fees batch-wise?", a: "Yes. Give each student a batch, so you can see students and their fees batch by batch." },
      { q: "What does it cost?", a: "The app is free. Automatic reminders are optional: 14 days free, then ₹199 a month for up to 500 reminders." },
    ],
  },
  {
    kind: "coaching", city: "Delhi", slug: "delhi", state: "Delhi",
    intro: "Delhi's coaching and tuition centres, from Rajinder Nagar and Mukherjee Nagar to neighbourhood tuition classes, collect fees monthly or in parts. A clear list of who owes what saves awkward calls.",
    faqs: [
      { q: "Can I send a polite reminder instead of calling?", a: "Yes. Each reminder is a short, polite WhatsApp message with the amount and a UPI pay link." },
      { q: "Can you load my Excel sheet?", a: "Yes. Send your Excel or Google Sheet and we load every student, batch and due date for you, free." },
    ],
  },
  // ── Added 2026-11-29 ──
  {
    kind: "library", city: "Pune", slug: "pune", state: "Maharashtra",
    intro: "Pune's abhyasikas, especially around Sadashiv Peth, Narayan Peth and Shaniwar Peth, are packed with MPSC aspirants who rent a desk by the month. Owners often run morning, evening and full-day batches in the same hall.",
    faqs: [
      { q: "Can reminders go in Marathi?", a: "Automatic reminders currently go in English with the student's name, amount and UPI pay link. For one-off messages, our free fee reminder generator writes them in Marathi." },
      { q: "Can I see which desks are empty?", a: "Yes. The seat map shows every seat, who has it and which are free, so you can fill empty desks quickly." },
    ],
  },
  {
    kind: "library", city: "Nagpur", slug: "nagpur", state: "Maharashtra",
    intro: "Nagpur has a growing number of abhyasikas and study rooms where students prepare for MPSC, banking and police recruitment exams. Students pay small monthly fees, and many join in the middle of the month.",
    faqs: [
      { q: "Students join in the middle of the month. Is that a problem?", a: "No. Each student's due date follows their own joining date, and you see who is due on each day." },
      { q: "Can I give a receipt?", a: "Yes. When you record a fee you can share a receipt on WhatsApp straight away." },
    ],
  },
  {
    kind: "library", city: "Bhopal", slug: "bhopal", state: "Madhya Pradesh",
    intro: "Bhopal's self-study libraries, many near MP Nagar and the city's college areas, serve students preparing for MPPSC, MP Police and other state exams. Owners manage shifts, seats and fees for students who come and go every few months.",
    faqs: [
      { q: "A student leaves for a month and comes back. Can I pause them?", a: "Yes. Pause the membership while they are away so they get no reminders, then resume when they return." },
      { q: "Do students need to install an app?", a: "No. Students just get a WhatsApp message with a UPI pay link. Only you use MemberBook." },
    ],
  },
  {
    kind: "library", city: "Kanpur", slug: "kanpur", state: "Uttar Pradesh",
    intro: "Kanpur's study libraries serve students preparing for UP government exams, SSC and banking, often in air-conditioned halls with fixed seats. Most owners still write fees in a register and send reminders by hand.",
    faqs: [
      { q: "Can I charge different fees for AC and non-AC seats?", a: "Yes. Make one plan for each, such as AC full day and non-AC full day, with its own price." },
      { q: "Can my staff record fees?", a: "Yes. Add a staff member so they can record payments at the desk, while you keep owner controls." },
    ],
  },
  {
    kind: "library", city: "Varanasi", slug: "varanasi", state: "Uttar Pradesh",
    intro: "Varanasi's self-study libraries, many close to BHU and the Lanka area, fill up with students preparing for competitive and university exams. Fees are monthly and many students rotate between shifts.",
    faqs: [
      { q: "Can a student move from the morning shift to full day?", a: "Yes. Change their plan on their page. The new fee and due date apply from the next cycle." },
      { q: "Can I load my old register?", a: "Yes. Send photos of the register pages and we type in every student and due date for you, free." },
    ],
  },
  {
    kind: "library", city: "Ranchi", slug: "ranchi", state: "Jharkhand",
    intro: "Ranchi's study libraries serve students preparing for JPSC, JSSC, banking and railway exams. Owners usually run one or two halls and keep fees in a notebook.",
    faqs: [
      { q: "Is it free for a small library with 40 seats?", a: "Yes. The app is free for any size. Automatic WhatsApp reminders are optional: 14 days free, then ₹199 a month." },
      { q: "Can I see total fees collected this month?", a: "Yes. The payments page shows what came in this month and what is still pending." },
    ],
  },
  {
    kind: "library", city: "Muzaffarpur", slug: "muzaffarpur", state: "Bihar",
    intro: "Like much of Bihar, Muzaffarpur has seen self-study libraries open on almost every busy street, serving students preparing for BPSC, SSC, railway and teacher exams. Monthly fees are small, so collecting them on time matters.",
    faqs: [
      { q: "My register is in Hindi. Can you load it?", a: "Yes. Send clear photos of each page and we load it, including names written in Hindi." },
      { q: "Can students pay by UPI?", a: "Yes. Each reminder has a UPI pay link to your own UPI ID, so students pay from PhonePe, Google Pay or any UPI app." },
    ],
  },
  {
    kind: "library", city: "Jodhpur", slug: "jodhpur", state: "Rajasthan",
    intro: "Jodhpur's self-study libraries serve RAS, REET, Patwari and other Rajasthan exam aspirants, with many students studying from early morning to late night. Shifts and seat numbers change often.",
    faqs: [
      { q: "Can I run 6-hour, 12-hour and full-day plans?", a: "Yes. Make one plan per shift length with its own price. Each student's due date follows their plan." },
      { q: "How quickly can I start?", a: "Send us your register on WhatsApp and we usually load it within a working day." },
    ],
  },
  {
    kind: "gym", city: "Bangalore", slug: "bangalore", state: "Karnataka",
    intro: "Bangalore has gyms in nearly every neighbourhood, from HSR Layout and Koramangala to Whitefield, and members switch gyms easily. Renewing members on time is what keeps a gym full.",
    faqs: [
      { q: "Can I send a message to members who stopped coming?", a: "Yes. With the Autopilot plan, paid-up members who stop checking in for a week get a friendly \"we miss you\" message on WhatsApp (it needs member check-in switched on)." },
      { q: "Can I give GST invoices?", a: "Yes. Add your GSTIN in settings and MemberBook makes a tax invoice for each payment." },
    ],
  },
  {
    kind: "gym", city: "Chennai", slug: "chennai", state: "Tamil Nadu",
    intro: "Chennai's gyms, from Anna Nagar and Velachery to OMR, run monthly, quarterly and yearly plans side by side. Members who renew late, or not at all, are the biggest leak.",
    faqs: [
      { q: "Can members pay in instalments for a yearly plan?", a: "Yes. Record each instalment as it comes in, and MemberBook shows the balance still due." },
      { q: "Can reminders go in Tamil?", a: "Automatic reminders go in English for now. Our free fee reminder guide has Tamil templates you can send yourself." },
    ],
  },
  {
    kind: "gym", city: "Kolkata", slug: "kolkata", state: "West Bengal",
    intro: "Kolkata's gyms range from old neighbourhood clubs to new fitness studios in Salt Lake and New Town. Many still track members in a register and collect fees in cash at the desk.",
    faqs: [
      { q: "Most of my members pay cash. Does it still help?", a: "Yes. Record cash payments in a tap. You still get one list of who is due and who is overdue each morning." },
      { q: "Can I send birthday wishes?", a: "Yes. With the Autopilot plan, members get a birthday wish on WhatsApp from your gym's name." },
    ],
  },
  {
    kind: "gym", city: "Ahmedabad", slug: "ahmedabad", state: "Gujarat",
    intro: "Ahmedabad's gyms in areas like Satellite, Bopal and Maninagar compete on price, so every member who quietly lets their plan lapse is a real loss. A daily renewal list keeps that from happening.",
    faqs: [
      { q: "Can I see this week's renewals?", a: "Yes. Collections lists every member due in the next few days and everyone already overdue." },
      { q: "Can a member freeze their membership?", a: "Yes. Pause a membership while the member is away. Their end date moves forward and reminders stop until you resume." },
    ],
  },
  {
    kind: "gym", city: "Jaipur", slug: "jaipur", state: "Rajasthan",
    intro: "Jaipur's gyms, from Malviya Nagar and Vaishali Nagar to Mansarovar, see a rush of new members in some months and quiet drop-offs in others. Following up on lapsed members by hand rarely happens.",
    faqs: [
      { q: "Can members check in themselves?", a: "Yes. Put up a free check-in QR poster at the desk. Members scan it and their visit is recorded." },
      { q: "Where does the money go?", a: "Straight to your own UPI ID. MemberBook never holds your fees." },
    ],
  },
  {
    kind: "gym", city: "Lucknow", slug: "lucknow", state: "Uttar Pradesh",
    intro: "Lucknow's gyms in Gomti Nagar, Indira Nagar and Aliganj mostly run monthly plans, which means renewals every single day. Missing a few each week adds up fast.",
    faqs: [
      { q: "Can I add a personal training fee on top of the plan?", a: "Yes. Make a separate plan for personal training with its own price and renewal date." },
      { q: "Do I need a computer at the gym?", a: "No. MemberBook works on your phone's browser, and you can add it to your home screen like an app." },
    ],
  },
  {
    kind: "coaching", city: "Jaipur", slug: "jaipur", state: "Rajasthan",
    intro: "Jaipur has a large coaching scene, from JEE and NEET classes to RAS, REET and Patwari batches around Gopalpura and Mahesh Nagar. Fees are paid monthly or in instalments, and following up on each one is slow.",
    faqs: [
      { q: "Can I collect fees in two or three instalments?", a: "Yes. Record each instalment and set the next due date. MemberBook shows what each student still owes." },
      { q: "Can I give a GST invoice?", a: "Yes. Add your GSTIN in settings and each payment gets a tax invoice you can share." },
    ],
  },
  {
    kind: "coaching", city: "Sikar", slug: "sikar", state: "Rajasthan",
    intro: "Sikar has grown into one of Rajasthan's biggest coaching towns for NEET and JEE, with many mid-size and small classes beside the large institutes. Most collect fees in instalments through the year.",
    faqs: [
      { q: "Can reminders go to the parent's number?", a: "Yes. Save the parent's WhatsApp number as the contact number and the reminders go to them." },
      { q: "Can I see which students still owe money?", a: "Yes. Collections lists every student with a fee due or overdue, with the amount." },
    ],
  },
  {
    kind: "coaching", city: "Lucknow", slug: "lucknow", state: "Uttar Pradesh",
    intro: "Lucknow's coaching classes, many around Aliganj and Kapoorthala, prepare students for board exams, UPSSSC, UP Police and other government exams. Batches are big and fee dates are spread out.",
    faqs: [
      { q: "Can I see fees batch by batch?", a: "Yes. Give each student a batch and you can see who has paid in each batch." },
      { q: "Is setup free?", a: "Yes. Send us your fee register or Excel sheet and we load every student for you, free." },
    ],
  },
  {
    kind: "coaching", city: "Indore", slug: "indore", state: "Madhya Pradesh",
    intro: "Indore's coaching hub around Bhawarkuan teaches MPPSC, banking and other exam batches, alongside school tuition classes across the city. Fee follow-ups usually happen on phone calls.",
    faqs: [
      { q: "Can I stop calling students for fees?", a: "Yes. Each student or parent gets a polite WhatsApp reminder with a UPI pay link, so you rarely need to call." },
      { q: "Can my staff use it?", a: "Yes. Add staff who can record fees and students, while you keep owner controls." },
    ],
  },
  {
    kind: "coaching", city: "Hyderabad", slug: "hyderabad", state: "Telangana",
    intro: "Hyderabad's coaching centres, from Ameerpet's software training institutes to group exam coaching in Ashok Nagar and Dilsukhnagar, mostly collect course fees in parts. Tracking who paid which part is the headache.",
    faqs: [
      { q: "Can I record part payments?", a: "Yes. Record each part as it comes in. MemberBook keeps the balance and the next due date." },
      { q: "Can students pay online?", a: "Each reminder has a UPI pay link to your own UPI ID. You can also connect your own Razorpay account for card and netbanking." },
    ],
  },
  {
    kind: "coaching", city: "Prayagraj", slug: "prayagraj", state: "Uttar Pradesh",
    intro: "Prayagraj's coaching classes around Civil Lines and Katra have prepared students for government exams for decades. Many are small classes run by one or two teachers who also handle the fees.",
    faqs: [
      { q: "I teach alone. Is this too complicated?", a: "No. You see one list of who has paid and who is due, and send each reminder in a tap. We set it up for you." },
      { q: "Can I export my data?", a: "Yes. You can export your student list to Excel at any time." },
    ],
  },
];

export function getLocalPage(kind: LocalKind, slug: string) {
  return localPages.find(p => p.kind === kind && p.slug === slug) ?? null;
}

export function localPagePath(p: Pick<LocalPage, "kind" | "slug">) {
  return `/${kindInfo[p.kind].path}/${p.slug}`;
}
