/** Admin navigation: one list used by the sidebar, phone tabs, "More" sheet and search. */

export type AdminBadgeKey = "inbox" | "uploads" | "bills" | "setupHelp" | "followUps";

export interface AdminNavItem {
  to: string;
  label: string;
  /** Short label for the phone tab bar. */
  short?: string;
  /** One line on what the page is for (More sheet, search). */
  hint: string;
  icon: string;
  badge?: AdminBadgeKey;
  /** Extra words search should match. */
  keywords?: string;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_ICONS = {
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5",
  inbox: "M4 4h16v12H8l-4 4z",
  businesses: "M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4",
  visitors: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  traffic: "M3 17l5-5 4 4 8-8M15 8h5v5",
  outreach: "M3 6h18v12H3zM3 6l9 7 9-7",
  usage: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  setup: "M14 3v5h5M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM9 14l2 2 4-4",
  money: "M3 6h18v12H3zM3 10h18M7 15h3",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  menu: "M4 6h16M4 12h16M4 18h16",
} as const;

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Today",
    items: [
      { to: "/admin/today", label: "Home", hint: "What needs you, key numbers", icon: ADMIN_ICONS.home, keywords: "today dashboard needs you morning email autopilot" },
      { to: "/admin/inbox", label: "Inbox", hint: "WhatsApp and email chats", icon: ADMIN_ICONS.inbox, badge: "inbox", keywords: "whatsapp email messages chats reply ai" },
    ],
  },
  {
    label: "Customers",
    items: [
      { to: "/admin/businesses", label: "Businesses", short: "Clients", hint: "Every business and its health", icon: ADMIN_ICONS.businesses, badge: "followUps", keywords: "clients owners gyms libraries crm follow up health churn" },
      { to: "/admin/setup", label: "Set up & uploads", short: "Set up", hint: "Create a business, load registers", icon: ADMIN_ICONS.setup, badge: "uploads", keywords: "new business create register upload excel photo invite link" },
      { to: "/admin/usage", label: "Setup help & usage", short: "Help", hint: "Owners who asked for help, activity", icon: ADMIN_ICONS.usage, badge: "setupHelp", keywords: "setup help requests login as usage activity signups help form" },
    ],
  },
  {
    label: "Money",
    items: [
      { to: "/admin/services", label: "Plans & bills", short: "Bills", hint: "Bills to check, add-ons, websites", icon: ADMIN_ICONS.money, badge: "bills", keywords: "billing upi paid waive add-ons pro autopilot website review switches" },
    ],
  },
  {
    label: "Growth",
    items: [
      { to: "/admin/traffic", label: "Traffic", hint: "Who is on the site now, Google", icon: ADMIN_ICONS.traffic, keywords: "live visitors google search console pages" },
      { to: "/admin/analytics", label: "Visitors", hint: "Sources, funnel, churn", icon: ADMIN_ICONS.visitors, keywords: "analytics sources cities funnel churn campaigns" },
      { to: "/admin/outreach", label: "Cold email", hint: "Leads and sends", icon: ADMIN_ICONS.outreach, keywords: "outreach leads resend campaigns" },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV.flatMap(g => g.items);

/** Phone bottom tabs; the rest sit in the "More" sheet. */
export const ADMIN_TAB_PATHS = ["/admin/today", "/admin/inbox", "/admin/businesses", "/admin/setup"];

export function adminNavItemFor(path: string): AdminNavItem | undefined {
  return ADMIN_NAV_ITEMS.find(i => path === i.to || path.startsWith(`${i.to}/`));
}
