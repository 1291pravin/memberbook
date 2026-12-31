<template>
  <div>
    <!-- Hero -->
    <section class="bg-slate-50 py-14 px-4 text-center">
      <div class="max-w-3xl mx-auto">
        <!-- Breadcrumb -->
        <nav class="flex items-center justify-center gap-1.5 text-sm text-slate-600 mb-6">
          <NuxtLink to="/" class="hover:text-primary-600 transition-colors">Home</NuxtLink>
          <span class="text-slate-400">/</span>
          <NuxtLink to="/tools" class="hover:text-primary-600 transition-colors">Free Tools</NuxtLink>
          <span class="text-slate-400">/</span>
          <span class="text-slate-700 font-medium">Gym Fee Receipt Generator</span>
        </nav>
        <h1 class="text-4xl font-bold text-slate-800">
          Gym Fee Receipt and Bill Generator (Free PDF)
        </h1>
        <p class="mt-4 text-lg text-slate-600">
          A gym fee receipt (or gym bill) should show your gym's name, a receipt number, the date, the member's name and phone, the plan, the period it covers and the date it is valid till, the amount and the payment mode (cash, UPI or card), and your signature. Fill in the form below and download a ready receipt as a PDF. Free, no sign-up.
        </p>
      </div>
    </section>

    <!-- Tool Section -->
    <section class="py-12 px-4">
      <div class="max-w-6xl mx-auto">
        <div class="grid lg:grid-cols-2 gap-8 items-start">

          <!-- Left: Form -->
          <div class="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h2 class="text-lg font-semibold text-slate-800 mb-5">Receipt Details</h2>
            <form class="space-y-5" @submit.prevent>

              <!-- Gym Name (full width) -->
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">Gym Name</label>
                <input
                  v-model="form.instituteName"
                  type="text"
                  placeholder="Iron Fitness Gym"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
              </div>

              <!-- Two-column grid -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <!-- Member Name -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Member Name</label>
                  <input
                    v-model="form.studentName"
                    type="text"
                    placeholder="Rahul Verma"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

                <!-- Member Phone -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Member Phone</label>
                  <input
                    v-model="form.parentName"
                    type="text"
                    placeholder="98XXXXXX10"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

                <!-- Class/Grade -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Plan</label>
                  <input
                    v-model="form.classGrade"
                    type="text"
                    placeholder="3 Months"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

                <!-- Subject/Course -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Valid Till</label>
                  <input
                    v-model="form.subject"
                    type="text"
                    placeholder="31 Mar 2027"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

                <!-- Fee Amount -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Fee Amount</label>
                  <div class="relative">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium select-none">₹</span>
                    <input
                      v-model="form.amount"
                      type="number"
                      min="0"
                      placeholder="3000"
                      class="w-full rounded-lg border border-slate-300 pl-7 pr-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                  </div>
                </div>

                <!-- Payment Method -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
                  <select
                    v-model="form.paymentMethod"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <!-- Payment Date -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Payment Date</label>
                  <input
                    v-model="form.paymentDate"
                    type="date"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

                <!-- Month Covered -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Fee For</label>
                  <div class="flex gap-2">
                    <select
                      v-model="form.monthCovered"
                      class="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                      <option v-for="month in months" :key="month" :value="month">{{ month }}</option>
                    </select>
                    <input
                      v-model="form.yearCovered"
                      type="number"
                      min="2000"
                      max="2100"
                      class="w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                  </div>
                </div>

                <!-- Receipt Serial Number -->
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Receipt Serial No.</label>
                  <input
                    v-model="form.serialNumber"
                    type="text"
                    placeholder="RCP-001"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                </div>

              </div>

              <!-- Action Buttons -->
              <div class="flex gap-3 pt-1">
                <AppButton variant="secondary" size="md" type="button" @click="resetForm">
                  Reset
                </AppButton>
                <AppButton variant="primary" size="md" type="button" :loading="isGenerating" @click="downloadPDF">
                  Download PDF
                </AppButton>
              </div>
              <p v-if="downloaded" class="text-sm text-slate-700">Receipt downloaded. <a href="#after-download" class="font-semibold text-primary-700 underline">Doing this every month?</a></p>

            </form>
          </div>

          <!-- Right: Preview -->
          <div class="lg:sticky lg:top-6">
            <h2 class="text-lg font-semibold text-slate-800 mb-4">Receipt Preview</h2>
            <div class="bg-white border border-slate-200 rounded-lg p-6 shadow-sm font-mono text-sm">

              <!-- Gym Name -->
              <div class="text-center border-b-2 border-slate-800 pb-3 mb-3">
                <div class="text-base font-bold text-slate-800 uppercase tracking-wide">
                  {{ form.instituteName || 'Gym Name' }}
                </div>
                <div class="text-xs text-slate-600 mt-0.5 font-semibold tracking-wider uppercase">
                  Gym Fee Receipt
                </div>
              </div>

              <!-- Receipt No + Date -->
              <div class="flex justify-between text-xs mb-3 pb-3 border-b border-slate-300">
                <span><span class="text-slate-500">Receipt No:</span> <span class="text-slate-800 font-semibold">{{ form.serialNumber || 'RCP-001' }}</span></span>
                <span><span class="text-slate-500">Date:</span> <span class="text-slate-800 font-semibold">{{ displayDate }}</span></span>
              </div>

              <!-- Member Details -->
              <div class="space-y-1.5 text-xs mb-3 pb-3 border-b border-slate-300">
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Member Name</span>
                  <span class="text-slate-800 font-medium">{{ form.studentName || '—' }}</span>
                </div>
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Phone</span>
                  <span class="text-slate-800 font-medium">{{ form.parentName || '—' }}</span>
                </div>
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Plan</span>
                  <span class="text-slate-800 font-medium">{{ form.classGrade || '—' }}</span>
                </div>
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Valid Till</span>
                  <span class="text-slate-800 font-medium">{{ form.subject || '—' }}</span>
                </div>
              </div>

              <!-- Month + Payment -->
              <div class="space-y-1.5 text-xs mb-4 pb-3 border-b border-slate-300">
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Fee For</span>
                  <span class="text-slate-800 font-medium">{{ form.monthCovered }} {{ form.yearCovered }}</span>
                </div>
                <div class="flex gap-2">
                  <span class="text-slate-500 w-32 shrink-0">Payment Method</span>
                  <span class="text-slate-800 font-medium">{{ form.paymentMethod }}</span>
                </div>
              </div>

              <!-- Amount Box -->
              <div class="border-2 border-slate-800 rounded p-3 text-center mb-4">
                <div class="text-xs text-slate-500 mb-0.5">Fee Amount</div>
                <div class="text-xl font-bold text-slate-800">{{ formattedAmount }}</div>
              </div>

              <!-- Footer -->
              <div class="text-center border-t-2 border-slate-800 pt-3">
                <div class="text-xs text-slate-700 font-semibold tracking-wide">Received With Thanks ✓</div>
                <div class="mt-4 flex justify-end">
                  <div class="text-xs text-slate-500 text-right">
                    <div class="border-t border-slate-400 pt-1 w-32">Authorised Signature</div>
                  </div>
                </div>
              </div>

            </div>

            <!-- Download button below preview -->
            <div class="mt-4">
              <AppButton variant="primary" size="lg" type="button" class="w-full" :loading="isGenerating" @click="downloadPDF">
                Download PDF
              </AppButton>
              <ToolNextStep
                v-if="downloaded"
                id="after-download"
                class="mt-4 scroll-mt-24"
                title="Receipt downloaded."
                :body="`Doing this for every member? Add your members to MemberBook free. It makes the receipt when you record a payment, and shows whose membership has run out.`"
                :label="form.instituteName ? `Add ${form.instituteName.slice(0, 30)} free` : 'Add your members free'"
                cta="gym_receipt_after_download"
                type="gym"
                :name="form.instituteName"
              />
            </div>
          </div>

        </div>
      </div>
    </section>

    <!-- Conversion CTA -->
    <section class="py-12 px-4">
      <div class="max-w-3xl mx-auto">
        <div class="bg-primary-50 border border-primary-200 rounded-xl p-6">
          <p class="text-slate-700 text-base mb-4">
            Writing receipts for 100 members every month?
            <strong class="text-slate-800">MemberBook makes a PDF receipt for every payment you record</strong>
            and keeps a full payment history for every member.
          </p>
          <NuxtLink to="/register" @click="saveSignupPrefill({ type: 'gym', name: form.instituteName, from: '/tools/gym-fee-receipt-generator' }); trackCtaClick('gym_receipt_try_memberbook_free')">
            <AppButton variant="primary" size="md">
              Try MemberBook Free →
            </AppButton>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- Plain format to copy -->
    <section class="py-12 px-4">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-semibold text-slate-800 mb-3">Gym fee receipt format (copy and use)</h2>
        <p class="text-slate-600 mb-4">
          Prefer to write receipts in a register book or a Word file? Copy this format. Every gym receipt needs these lines.
        </p>
        <pre class="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-800 whitespace-pre-wrap font-mono leading-relaxed">{{ receiptFormatText }}</pre>
        <div class="mt-3 flex items-center gap-3">
          <AppButton variant="secondary" size="sm" @click="copyFormat">
            {{ formatCopied ? "Copied" : "Copy format" }}
          </AppButton>
          <span class="text-sm text-slate-600">Or fill the form above to get a ready PDF.</span>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="py-12 px-4 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-semibold text-slate-800 mb-8">Frequently Asked Questions</h2>
        <div class="space-y-6">

          <div v-for="faq in faqs" :key="faq.q" class="bg-white rounded-xl border border-slate-200 p-6">
            <h3 class="text-base font-semibold text-slate-800 mb-2">{{ faq.q }}</h3>
            <p class="text-sm text-slate-600 leading-relaxed">{{ faq.a }}</p>
          </div>

        </div>
      </div>
    </section>

  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const { trackCtaClick } = useAnalytics();

const faqs = [
  {
    q: "How do I make a gym fee receipt online?",
    a: "Fill in your gym name, the member's name and phone, the plan, the period and amount in the form at the top of this page, check the preview, then tap Download PDF. The receipt saves to your phone or computer, ready to print or send on WhatsApp. It is free and needs no sign-up.",
  },
  {
    q: "What should a gym bill or receipt include?",
    a: "Gym name and address, a receipt number, the date, the member's name and phone, the plan (for example 3 months), the month or period paid for and the date the membership is valid till, the amount, the payment mode and a signature.",
  },
  {
    q: "Is GST charged on gym fees?",
    a: "Gym and fitness services are generally taxable under GST, but a gym only charges GST if it is registered for GST. If you are registered, your receipt needs your GSTIN and the tax shown separately, which this simple receipt does not do. Check with your accountant.",
  },
  {
    q: "Why write the valid-till date on the receipt?",
    a: "It ends most arguments about when a membership runs out. The member has the date in writing, and you can check it at the desk.",
  },
  {
    q: "How do I make receipts for many members quickly?",
    a: "For a few receipts this free tool is enough. With many members, MemberBook makes a PDF receipt for every payment you record and keeps each member's payment history.",
  },
];

const receiptFormatText = `GYM FEE RECEIPT
[Gym name], [Address], Ph: [Phone]

Receipt No: ______
Date: __/__/____
Member name: _________________________
Phone: _______________________________
Plan: 1 month / 3 months / 6 months / 1 year
Fee for (period): ____________________
Valid till: __/__/____
Amount: Rs. ______
Amount in words: ______________________ only
Paid by: Cash / UPI / Card   Ref: ________

Received by: __________________ (Signature)`;

// ── SEO ──────────────────────────────────────────────────────────────────────

const pageTitle = "Gym Fee Receipt & Bill Generator: Free PDF";
const pageDescription = "Free gym fee receipt and bill generator: enter the member, plan, period, valid-till date and amount, then download a PDF receipt. Plus a gym receipt format to copy. No sign-up.";

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/tools/gym-fee-receipt-generator`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: pageTitle,
  twitterDescription: pageDescription,
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [{ rel: "canonical", href: `${appUrl}/tools/gym-fee-receipt-generator` }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Free Gym Fee Receipt Generator",
        "description": "Make a gym fee receipt or bill and download it as a PDF, for gyms and fitness studios in India",
        "url": `${appUrl}/tools/gym-fee-receipt-generator`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web Browser",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR" },
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": appUrl },
          { "@type": "ListItem", "position": 2, "name": "Free Tools", "item": `${appUrl}/tools` },
          { "@type": "ListItem", "position": 3, "name": "Gym Fee Receipt Generator", "item": `${appUrl}/tools/gym-fee-receipt-generator` },
        ],
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map(f => ({ "@type": "Question", "name": f.q, "acceptedAnswer": { "@type": "Answer", "text": f.a } })),
      }),
    },
  ],
});

// ── State ─────────────────────────────────────────────────────────────────────

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const currentYear = new Date().getFullYear();

const form = reactive({
  instituteName: "",
  studentName: "",
  parentName: "",
  classGrade: "",
  subject: "",
  amount: "",
  paymentMethod: "Cash",
  paymentDate: new Date().toISOString().split("T")[0],
  monthCovered: months[new Date().getMonth()],
  yearCovered: currentYear.toString(),
  serialNumber: "RCP-001",
});

const isGenerating = ref(false);

// ── Computed ──────────────────────────────────────────────────────────────────

const formattedAmount = computed(() =>
  form.amount ? `₹${Number(form.amount).toLocaleString("en-IN")}` : "₹0",
);

const displayDate = computed(() => {
  if (!form.paymentDate) return "—";
  const [y, m, d] = form.paymentDate.split("-");
  return `${d}/${m}/${y}`;
});

// ── Lifecycle ─────────────────────────────────────────────────────────────────

onMounted(() => {
  form.serialNumber = `RCP-${Date.now().toString().slice(-3).padStart(3, "0")}`;
});

// ── Actions ───────────────────────────────────────────────────────────────────

function resetForm() {
  form.instituteName = "";
  form.studentName = "";
  form.parentName = "";
  form.classGrade = "";
  form.subject = "";
  form.amount = "";
  form.paymentMethod = "Cash";
  form.paymentDate = new Date().toISOString().split("T")[0];
  form.monthCovered = months[new Date().getMonth()];
  form.yearCovered = currentYear.toString();
  form.serialNumber = `RCP-${Date.now().toString().slice(-3).padStart(3, "0")}`;
}

const downloaded = ref(false);

async function downloadPDF() {
  if (isGenerating.value) return;
  isGenerating.value = true;

  try {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a5" });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;

    // Helpers
    const centerX = pageWidth / 2;

    function drawLine(y: number, color = "#cccccc") {
      doc.setDrawColor(color);
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageWidth - margin, y);
    }

    function labelValue(label: string, value: string, y: number, labelX = margin, valueX = margin + 40) {
      doc.setFontSize(9);
      doc.setTextColor("#666666");
      doc.text(label, labelX, y);
      doc.setTextColor("#111111");
      doc.text(value || "—", valueX, y);
    }

    let y = 16;

    // ── Gym Name ──
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#111111");
    const gymName = form.instituteName || "Gym Name";
    doc.text(gymName.toUpperCase(), centerX, y, { align: "center" });
    y += 7;

    // ── "Fee Receipt" subtitle ──
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#444444");
    doc.text("GYM FEE RECEIPT", centerX, y, { align: "center" });
    y += 4;

    // ── Top rule ──
    doc.setDrawColor("#111111");
    doc.setLineWidth(0.6);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    // ── Receipt No + Date on same row ──
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#666666");
    doc.text("Receipt No:", margin, y);
    doc.setTextColor("#111111");
    doc.text(form.serialNumber || "RCP-001", margin + 22, y);

    doc.setTextColor("#666666");
    const dateLabel = "Date:";
    const dateValue = displayDate.value;
    const dateValueWidth = doc.getTextWidth(dateValue);
    const dateLabelWidth = doc.getTextWidth(dateLabel);
    doc.text(dateLabel, pageWidth - margin - dateLabelWidth - dateValueWidth - 2, y);
    doc.setTextColor("#111111");
    doc.text(dateValue, pageWidth - margin - dateValueWidth, y);
    y += 5;

    drawLine(y);
    y += 5;

    // ── Member Details ──
    doc.setFont("helvetica", "normal");
    labelValue("Member Name", form.studentName, y);
    y += 6;
    labelValue("Phone", form.parentName, y);
    y += 6;
    labelValue("Plan", form.classGrade, y);
    y += 6;
    labelValue("Valid Till", form.subject, y);
    y += 5;

    drawLine(y);
    y += 5;

    // ── Month + Payment Method ──
    labelValue("Fee For", `${form.monthCovered} ${form.yearCovered}`, y);
    y += 6;
    labelValue("Payment Method", form.paymentMethod, y);
    y += 5;

    drawLine(y);
    y += 6;

    // ── Amount Box ──
    const boxHeight = 20;
    const boxY = y;
    doc.setDrawColor("#111111");
    doc.setLineWidth(0.5);
    doc.rect(margin, boxY, contentWidth, boxHeight);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#666666");
    doc.text("Fee Amount", centerX, boxY + 6, { align: "center" });

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#111111");
    const amountText = form.amount
      ? `Rs. ${Number(form.amount).toLocaleString("en-IN")}`
      : "Rs. 0";
    doc.text(amountText, centerX, boxY + 14, { align: "center" });

    y += boxHeight + 6;

    // ── Bottom rule ──
    doc.setDrawColor("#111111");
    doc.setLineWidth(0.6);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    // ── Received With Thanks ──
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#111111");
    doc.text("Received With Thanks", centerX, y, { align: "center" });
    y += 14;

    // ── Signature line ──
    doc.setDrawColor("#aaaaaa");
    doc.setLineWidth(0.3);
    const sigLineWidth = 45;
    doc.line(pageWidth - margin - sigLineWidth, y, pageWidth - margin, y);
    y += 4;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#888888");
    doc.text("Authorised Signature", pageWidth - margin - sigLineWidth / 2, y, { align: "center" });

    doc.save(`gym-receipt-${form.serialNumber || "RCP"}.pdf`);
    downloaded.value = true;
  }
  finally {
    isGenerating.value = false;
  }
}

const formatCopied = ref(false);
async function copyFormat() {
  try {
    await navigator.clipboard.writeText(receiptFormatText);
    formatCopied.value = true;
    trackCtaClick("gym_receipt_copy_format");
    setTimeout(() => (formatCopied.value = false), 2000);
  } catch {
    formatCopied.value = false;
  }
}
</script>
