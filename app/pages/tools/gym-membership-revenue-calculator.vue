<template>
  <div>
    <!-- Hero -->
    <section class="bg-slate-50 py-14 px-4 text-center">
      <div class="max-w-3xl mx-auto">
        <!-- Breadcrumb -->
        <nav class="flex items-center justify-center gap-2 text-sm text-slate-600 mb-6">
          <NuxtLink to="/" class="hover:text-primary-600 transition-colors">Home</NuxtLink>
          <span class="text-slate-400">/</span>
          <NuxtLink to="/tools" class="hover:text-primary-600 transition-colors">Free Tools</NuxtLink>
          <span class="text-slate-400">/</span>
          <span class="text-slate-800 font-medium">Gym Profit Calculator</span>
        </nav>

        <h1 class="text-4xl font-bold text-slate-800">
          Gym Profit Calculator: How Much Does a Gym Owner Earn per Month?
        </h1>
        <p class="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
          A gym with 150 members paying ₹1,200 a month brings in about ₹1,80,000 a month before costs. If 1 in 5 members stops paying, that drops by ₹36,000. Enter your own members, fees, rent and salaries below to see your monthly profit, yearly revenue and how much unpaid fees cost you.
        </p>
      </div>
    </section>

    <!-- Calculator -->
    <section class="py-12 px-4">
      <div class="max-w-6xl mx-auto">
        <div class="grid lg:grid-cols-2 gap-8 items-start">

          <!-- Left: Inputs -->
          <div>
            <h2 class="text-xl font-semibold text-slate-800 mb-5">Your Membership Plans</h2>

            <!-- Plan Rows -->
            <div>
              <div
                v-for="plan in plans"
                :key="plan.id"
                class="bg-white border border-slate-200 rounded-lg p-4 mb-3"
              >
                <div class="flex items-center justify-between mb-3">
                  <label class="text-sm font-medium text-slate-700">Plan Name</label>
                  <button
                    v-if="plans.length > 1"
                    type="button"
                    class="text-slate-400 hover:text-red-500 transition-colors text-lg leading-none"
                    aria-label="Remove plan"
                    @click="removePlan(plan.id)"
                  >
                    &times;
                  </button>
                </div>
                <input
                  v-model="plan.name"
                  type="text"
                  placeholder="Monthly Plan"
                  class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500 mb-3"
                >
                <div class="grid grid-cols-3 gap-3">
                  <div>
                    <label class="block text-xs font-medium text-slate-700 mb-1">Plan price (₹)</label>
                    <input
                      v-model.number="plan.price"
                      type="number"
                      min="0"
                      placeholder="1500"
                      class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-700 mb-1">Duration</label>
                    <select
                      v-model.number="plan.duration"
                      class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                    >
                      <option :value="1">1 month</option>
                      <option :value="3">3 months</option>
                      <option :value="6">6 months</option>
                      <option :value="12">12 months</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-700 mb-1">Members</label>
                    <input
                      v-model.number="plan.members"
                      type="number"
                      min="0"
                      placeholder="30"
                      class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                  </div>
                </div>
                <p v-if="plan.duration > 1 && plan.price > 0" class="text-xs text-slate-500 mt-1">
                  = {{ formatCurrency(Math.round(plan.price / plan.duration)) }}/month per member
                </p>
              </div>
            </div>

            <!-- Add Plan -->
            <button
              type="button"
              class="inline-flex items-center gap-2 text-sm font-medium text-primary-600 hover:text-primary-700 transition-colors mt-1 mb-8"
              @click="addPlan"
            >
              <span class="text-lg leading-none">+</span> Add Another Plan
            </button>

            <!-- Monthly Costs -->
            <div class="bg-white border border-slate-200 rounded-lg p-4 mb-8">
              <h3 class="text-sm font-semibold text-slate-700 mb-1">Monthly costs</h3>
              <p class="text-xs text-slate-600 mb-3">Example numbers. Change them to yours to see your profit.</p>
              <div class="grid grid-cols-3 gap-3">
                <div v-for="c in costFields" :key="c.key">
                  <label :for="'cost-' + c.key" class="block text-xs font-medium text-slate-700 mb-1">{{ c.label }}</label>
                  <input
                    :id="'cost-' + c.key"
                    v-model.number="costs[c.key]"
                    type="number"
                    min="0"
                    inputmode="numeric"
                    class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                </div>
              </div>
            </div>

            <!-- Churn Slider -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="text-sm font-medium text-slate-700">Monthly Churn Rate</label>
                <span class="text-sm font-semibold text-slate-800">{{ defaultRate }}%</span>
              </div>
              <p class="text-xs text-slate-600 mb-2">
                {{ defaultRate }}% of members don't renew each month — you lose that revenue.
              </p>
              <input
                v-model.number="defaultRate"
                type="range"
                min="0"
                max="40"
                step="1"
                class="w-full accent-green-500"
              >
              <div class="flex justify-between text-xs text-slate-500 mt-1">
                <span>0%</span>
                <span>40%</span>
              </div>
              <p class="text-xs text-slate-500 mt-2">
                There's no reliable published figure for India. Not sure? Count how many members didn't renew last month.
              </p>
            </div>
          </div>

          <!-- Right: Results -->
          <div class="space-y-6">
            <h2 class="text-xl font-semibold text-slate-800">Your profit and revenue</h2>

            <!-- Profit -->
            <div class="rounded-xl p-5 text-center border" :class="monthlyProfit >= 0 ? 'bg-primary-50 border-primary-200' : 'bg-red-50 border-red-200'">
              <p class="text-sm font-medium text-slate-700 mb-1">Monthly profit after costs</p>
              <p class="text-3xl font-bold" :class="monthlyProfit >= 0 ? 'text-slate-800' : 'text-red-700'">{{ formatCurrency(monthlyProfit) }}</p>
              <p class="text-xs text-slate-600 mt-1">
                {{ formatCurrency(monthlyNet) }} net revenue minus {{ formatCurrency(monthlyCosts) }} costs. About {{ formatCurrency(monthlyProfit * 12) }} a year.
              </p>
            </div>

            <!-- Revenue Cards 2×2 -->
            <div class="grid grid-cols-2 gap-4">
              <div class="bg-white border border-slate-200 rounded-xl p-5 text-center">
                <p class="text-xs font-medium text-slate-600 mb-1">Monthly Gross Revenue</p>
                <p class="text-2xl font-bold text-slate-800">{{ formatCurrency(monthlyGross) }}</p>
              </div>
              <div class="bg-white border border-slate-200 rounded-xl p-5 text-center">
                <p class="text-xs font-medium text-slate-600 mb-1">Monthly Net Revenue</p>
                <p class="text-2xl font-bold text-slate-800">{{ formatCurrency(monthlyNet) }}</p>
              </div>
              <div class="bg-white border border-slate-200 rounded-xl p-5 text-center">
                <p class="text-xs font-medium text-slate-600 mb-1">Annual Revenue (projected)</p>
                <p class="text-2xl font-bold text-slate-800">{{ formatCurrency(annualRevenue) }}</p>
              </div>
              <div class="bg-white border border-slate-200 rounded-xl p-5 text-center">
                <p class="text-xs font-medium text-slate-600 mb-1">Revenue Lost to Churn/yr</p>
                <p class="text-2xl font-bold text-red-600">{{ formatCurrency(annualDefaultLoss) }}</p>
              </div>
            </div>

            <!-- How it's calculated -->
            <p class="text-xs text-slate-500 -mt-2">
              Gross = sum of (plan price &divide; duration &times; members). Net = Gross minus {{ defaultRate }}% churn. Annual = Net &times; 12.
            </p>

            <!-- Plan Breakdown Bars -->
            <div class="bg-white border border-slate-200 rounded-xl p-5">
              <h3 class="text-sm font-semibold text-slate-700 mb-4">Plan Breakdown</h3>
              <div v-if="monthlyGross > 0" class="space-y-3">
                <div v-for="plan in plans" :key="plan.id">
                  <div class="flex items-center justify-between text-xs text-slate-700 mb-1">
                    <span class="font-medium truncate max-w-[140px]">{{ plan.name || 'Unnamed Plan' }}</span>
                    <span class="text-slate-600 ml-2 shrink-0">
                      {{ formatCurrency(planMonthlyRevenue(plan)) }}
                      <span class="text-slate-500">({{ planPercentage(plan) }}%)</span>
                    </span>
                  </div>
                  <div class="h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      class="h-4 bg-primary-500 rounded-full transition-all duration-300"
                      :style="{ width: planPercentage(plan) + '%' }"
                    />
                  </div>
                </div>
              </div>
              <p v-else class="text-sm text-slate-500">Enter plan details to see breakdown.</p>
            </div>

            <!-- Gross vs Net Bar -->
            <div class="bg-white border border-slate-200 rounded-xl p-5">
              <h3 class="text-sm font-semibold text-slate-700 mb-4">Gross vs Net (Monthly)</h3>
              <div class="space-y-2">
                <div>
                  <div class="flex justify-between text-xs text-slate-600 mb-1">
                    <span>Gross Revenue</span>
                    <span>{{ formatCurrency(monthlyGross) }}</span>
                  </div>
                  <div class="h-4 bg-slate-200 rounded-full" />
                </div>
                <div>
                  <div class="flex justify-between text-xs text-slate-600 mb-1">
                    <span>Net Revenue (after churn)</span>
                    <span>{{ formatCurrency(monthlyNet) }}</span>
                  </div>
                  <div class="h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      class="h-4 bg-primary-500 rounded-full transition-all duration-300"
                      :style="{ width: (100 - defaultRate) + '%' }"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- What If Section -->
            <div class="bg-white border border-slate-200 rounded-xl p-5">
              <h3 class="text-sm font-semibold text-slate-700 mb-1">What If You Reduced Churn?</h3>
              <p class="text-xs text-slate-600 mb-4">
                Extra annual revenue you'd keep by lowering your churn rate.
              </p>
              <div v-if="defaultRate > 0 && annualDefaultLoss > 0" class="space-y-3">
                <div
                  v-for="reduction in whatIfReductions"
                  :key="reduction.by"
                  class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                >
                  <span class="text-sm text-slate-700">
                    Reduce churn by {{ reduction.by }}%
                  </span>
                  <span class="text-sm font-semibold text-green-600">
                    + {{ formatCurrency(reduction.recovery) }}/yr
                  </span>
                </div>
              </div>
              <p v-else-if="defaultRate === 0" class="text-sm text-slate-500">
                Your default rate is already at 0% — great job!
              </p>
              <p v-else class="text-sm text-slate-500">
                Enter plan details to see recovery potential.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Conversion CTA -->
    <section class="py-12 px-4">
      <div class="max-w-2xl mx-auto">
        <div class="bg-primary-50 border border-primary-200 rounded-xl p-6 text-center">
          <p class="text-lg font-semibold text-slate-800 mb-2">
            Are you actually collecting
            <span class="text-primary-700">{{ formatCurrency(monthlyNet) }}</span>
            every month?
          </p>
          <p class="text-slate-600 mb-6 text-sm">
            Add your members to MemberBook free. It lists who hasn't paid this month and makes a WhatsApp reminder with your UPI pay link for each one.
          </p>
          <NuxtLink to="/register" @click="saveSignupPrefill({ type: 'gym', from: '/tools/gym-membership-revenue-calculator' }); trackCtaClick('calculator_try_memberbook_free')">
            <AppButton variant="primary" size="lg">
              See who owes you, free →
            </AppButton>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- Related Tools & Resources -->
    <section class="py-12 px-4 bg-white">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl font-semibold text-slate-800 mb-6 text-center">Related Tools & Resources</h2>
        <div class="grid md:grid-cols-3 gap-6">
          <NuxtLink to="/tools/gym-churn-rate-retention-calculator" class="block bg-slate-50 border border-slate-200 rounded-xl p-6 hover:border-primary-300 hover:shadow-md transition-all">
            <h3 class="font-semibold text-slate-800 mb-2">Churn Rate Calculator</h3>
            <p class="text-sm text-slate-600">Calculate your gym's member retention rate and see how churn affects long-term revenue.</p>
          </NuxtLink>
          <NuxtLink to="/blog/gym-bill-receipt-generator-india" class="block bg-slate-50 border border-slate-200 rounded-xl p-6 hover:border-primary-300 hover:shadow-md transition-all">
            <h3 class="font-semibold text-slate-800 mb-2">Gym Bill & Receipt Guide</h3>
            <p class="text-sm text-slate-600">See what to include in gym membership bills, receipts, and payment records.</p>
          </NuxtLink>
          <NuxtLink to="/blog/gym-owner-income-india" class="block bg-slate-50 border border-slate-200 rounded-xl p-6 hover:border-primary-300 hover:shadow-md transition-all">
            <h3 class="font-semibold text-slate-800 mb-2">Gym Owner Income Guide</h3>
            <p class="text-sm text-slate-600">How much does a gym owner earn in India? Complete breakdown of income, costs, and profit margins.</p>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="py-14 px-4 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-semibold text-slate-800 mb-8 text-center">
          Frequently Asked Questions
        </h2>
        <div class="space-y-4">
          <div
            v-for="(faq, index) in faqs"
            :key="index"
            class="bg-white border border-slate-200 rounded-xl p-6"
          >
            <h3 class="text-base font-semibold text-slate-800 mb-2">{{ faq.q }}</h3>
            <p class="text-sm text-slate-600 leading-relaxed">{{ faq.a }}</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
interface Plan {
  id: number
  name: string
  price: number
  duration: number // months
  members: number
}

definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const { trackCtaClick } = useAnalytics();

// --- Reactive state ---

const plans = ref<Plan[]>([
  { id: 1, name: "Monthly Plan", price: 1500, duration: 1, members: 30 },
  { id: 2, name: "Quarterly Plan", price: 4000, duration: 3, members: 15 },
]);
const defaultRate = ref(15);
const costs = ref<Record<"rent" | "staff" | "other", number>>({ rent: 20000, staff: 15000, other: 8000 });
const costFields = [
  { key: "rent", label: "Rent (₹)" },
  { key: "staff", label: "Salaries (₹)" },
  { key: "other", label: "Power & other (₹)" },
] as const;
let nextId = 3;

// --- Plan management ---

function addPlan() {
  plans.value.push({ id: nextId++, name: "", price: 0, duration: 1, members: 0 });
}

function removePlan(id: number) {
  if (plans.value.length > 1) {
    plans.value = plans.value.filter(p => p.id !== id);
  }
}

// --- Computed revenue values ---

function planMonthlyRevenue(plan: Plan): number {
  const duration = plan.duration || 1;
  return Math.round((plan.price / duration) * plan.members);
}

const monthlyGross = computed(() =>
  plans.value.reduce((sum, p) => sum + planMonthlyRevenue(p), 0),
);

const monthlyNet = computed(() =>
  Math.round(monthlyGross.value * (1 - defaultRate.value / 100)),
);

const monthlyCosts = computed(() =>
  (costs.value.rent || 0) + (costs.value.staff || 0) + (costs.value.other || 0),
);

const monthlyProfit = computed(() => monthlyNet.value - monthlyCosts.value);

const annualRevenue = computed(() => monthlyNet.value * 12);

const annualDefaultLoss = computed(() =>
  (monthlyGross.value - monthlyNet.value) * 12,
);

// --- Helpers ---

function planPercentage(plan: Plan): number {
  if (monthlyGross.value === 0) return 0;
  return Math.round(planMonthlyRevenue(plan) / monthlyGross.value * 100);
}

function formatCurrency(n: number): string {
  return (n < 0 ? "−₹" : "₹") + Math.abs(n).toLocaleString("en-IN");
}

function whatIfRecovery(reduceBy: number): number {
  if (defaultRate.value === 0) return 0;
  const currentDefaultRevenue = monthlyGross.value - monthlyNet.value;
  return Math.round(currentDefaultRevenue * (reduceBy / defaultRate.value) * 12);
}

const whatIfReductions = computed(() => {
  const reductions = [10, 20, 50];
  return reductions
    .filter(r => r <= defaultRate.value)
    .map(r => ({ by: r, recovery: whatIfRecovery(r) }));
});

// --- FAQ content ---

const faqs = [
  {
    q: "How much revenue does a gym make per month in India?",
    a: "A small gym with 50–100 members and an average membership of ₹1,500/month can expect ₹75,000–₹1,50,000 in gross monthly revenue. Larger gyms in metro cities with premium plans can earn ₹3–10 lakh/month. Net revenue depends heavily on how many members don't renew each month, so measure your own rate with this calculator.",
  },
  {
    q: "How do I calculate my gym's monthly membership income?",
    a: "Multiply the number of active members on each plan by that plan's monthly price, then sum across all plans. For example: 30 members × ₹1,500 + 15 members × ₹1,333 (quarterly plan amortised) = ₹45,000 + ₹20,000 = ₹65,000 gross monthly. Subtract your default rate to get net revenue.",
  },
  {
    q: "What is a good default rate for gym memberships in India?",
    a: "There is no reliable published benchmark for Indian gyms, so the useful number is your own: count how many monthly members did not renew last month and divide by your active members. If more than 1 in 10 lapse, timely renewal reminders with an easy UPI pay link are usually the cheapest fix.",
  },
  {
    q: "How can I increase my gym's annual revenue?",
    a: "Three things usually help most: first, reduce defaults with timely WhatsApp renewal reminders; second, upsell members to longer-term plans (quarterly or annual) which have lower churn; and third, introduce add-on services like personal training, diet plans, or locker fees. Even a 5% reduction in defaults can add lakhs to your annual revenue.",
  },
  {
    q: "What is the average gym membership price in India?",
    a: "Monthly gym memberships in India typically range from ₹800 to ₹3,000 depending on city and facilities. Tier-1 cities like Mumbai and Bengaluru average ₹1,500–₹3,000, while tier-2 and tier-3 cities see ₹800–₹1,500. Premium gyms with equipment and classes can charge ₹4,000–₹8,000/month.",
  },
  {
    q: "How do I reduce payment defaults in my gym?",
    a: "Remind members on WhatsApp a few days before their plan ends and again on the day, with a UPI pay link so renewing takes one tap. A small discount for renewing early and a daily list of expiring members also help. MemberBook gives you that daily list and the pay links free, and on the Autopilot plan sends the reminders for you.",
  },
  {
    q: "Is there free software to track gym membership revenue?",
    a: "Yes. MemberBook is free and gives you a revenue dashboard, expiry tracking and one-tap WhatsApp renewal reminders (sent for you on the Autopilot plan, ₹199 a month). It is built specifically for Indian gyms and supports all common membership plan types. You can sign up and start tracking your revenue within minutes.",
  },
];

// --- SEO & Schemas ---

useSeoMeta({
  title: "Gym Profit Calculator India: Monthly Income After Costs",
  description:
    "How much does a gym owner earn per month in India? Enter your members, fees, rent and salaries to see your gym's monthly profit. Free, no signup.",
  ogTitle: "Gym Profit Calculator India: Monthly Income After Costs",
  ogDescription:
    "How much does a gym owner earn per month in India? Enter your members, fees, rent and salaries to see your gym's monthly profit. Free, no signup.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/tools/gym-membership-revenue-calculator`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "Gym Profit Calculator India: Monthly Income After Costs",
  twitterDescription:
    "Free calculator for Indian gym owners: monthly revenue, costs, profit and money lost to members who don't renew.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/tools/gym-membership-revenue-calculator` },
  ],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Gym Profit and Revenue Calculator",
        "description": "Free tool to estimate a gym's monthly revenue, costs and profit, and the money lost to members who don't renew, for Indian gyms",
        "url": `${appUrl}/tools/gym-membership-revenue-calculator`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web Browser",
        "isAccessibleForFree": true,
        "featureList": [
          "Monthly and annual gym revenue estimate",
          "Monthly profit after rent, salaries and other costs",
          "Default loss impact calculator",
          "Renewal rate what-if analysis",
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "INR",
        },
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": appUrl,
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Free Tools",
            "item": `${appUrl}/tools`,
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": "Gym Profit Calculator",
            "item": `${appUrl}/tools/gym-membership-revenue-calculator`,
          },
        ],
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "How much revenue does a gym make per month in India?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "A small gym with 50–100 members and an average membership of ₹1,500/month can expect ₹75,000–₹1,50,000 in gross monthly revenue. Larger gyms in metro cities with premium plans can earn ₹3–10 lakh/month. Net revenue depends heavily on how many members don't renew each month, so measure your own rate with this calculator.",
            },
          },
          {
            "@type": "Question",
            "name": "How do I calculate my gym's monthly membership income?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Multiply the number of active members on each plan by that plan's monthly price, then sum across all plans. For example: 30 members × ₹1,500 + 15 members × ₹1,333 (quarterly plan amortised) = ₹45,000 + ₹20,000 = ₹65,000 gross monthly. Subtract your default rate to get net revenue.",
            },
          },
          {
            "@type": "Question",
            "name": "What is a good default rate for gym memberships in India?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "There is no reliable published benchmark for Indian gyms, so the useful number is your own: count how many monthly members did not renew last month and divide by your active members. If more than 1 in 10 lapse, timely renewal reminders with an easy UPI pay link are usually the cheapest fix.",
            },
          },
          {
            "@type": "Question",
            "name": "How can I increase my gym's annual revenue?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Three things usually help most: first, reduce defaults with timely WhatsApp renewal reminders; second, upsell members to longer-term plans (quarterly or annual) which have lower churn; and third, introduce add-on services like personal training, diet plans, or locker fees. Even a 5% reduction in defaults can add lakhs to your annual revenue.",
            },
          },
          {
            "@type": "Question",
            "name": "What is the average gym membership price in India?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Monthly gym memberships in India typically range from ₹800 to ₹3,000 depending on city and facilities. Tier-1 cities like Mumbai and Bengaluru average ₹1,500–₹3,000, while tier-2 and tier-3 cities see ₹800–₹1,500. Premium gyms with equipment and classes can charge ₹4,000–₹8,000/month.",
            },
          },
          {
            "@type": "Question",
            "name": "How do I reduce payment defaults in my gym?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Remind members on WhatsApp a few days before their plan ends and again on the day, with a UPI pay link so renewing takes one tap. A small discount for renewing early and a daily list of expiring members also help. MemberBook gives you that daily list and the pay links free, and on the Autopilot plan sends the reminders for you.",
            },
          },
          {
            "@type": "Question",
            "name": "Is there free software to track gym membership revenue?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes. MemberBook is free and gives you a revenue dashboard, expiry tracking and one-tap WhatsApp renewal reminders (sent for you on the Autopilot plan, ₹199 a month). It is built specifically for Indian gyms and supports all common membership plan types. You can sign up and start tracking your revenue within minutes.",
            },
          },
        ],
      }),
    },
  ],
});
</script>
