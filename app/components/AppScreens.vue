<template>
  <figure class="app-screens" :aria-label="`Sample MemberBook screens for a ${k.label}, with made-up members`">
    <div class="app-screens__row">
      <!-- 1. Fees due (owner's app) -->
      <div class="as-item">
        <div class="as-phone" aria-hidden="true">
          <div class="as-screen">
            <div class="as-appbar">
              <span class="as-appbar__brand"><BrandMark :size="16" /> {{ k.business }}</span>
            </div>
            <div class="as-body">
              <p class="as-title">Fees due</p>
              <p class="as-sub">Who owes you money. Remind them on WhatsApp, or mark them paid.</p>
              <div class="as-stats">
                <div class="as-stat"><span>Overdue</span><strong>{{ k.overdueTotal }}</strong><em>2 {{ k.people }}</em></div>
                <div class="as-stat"><span>Due in next 3 days</span><strong>{{ k.soonTotal }}</strong><em>3 {{ k.people }}</em></div>
              </div>
              <div class="as-tabs"><b>Overdue <i>(2)</i></b><span>Due soon <i>(3)</i></span></div>
              <div v-for="m in k.rows" :key="m.name" class="as-card">
                <div class="as-card__top">
                  <div>
                    <p class="as-name">{{ m.name }}</p>
                    <p class="as-meta">{{ m.plan }} · {{ m.when }}</p>
                  </div>
                  <p class="as-amt">{{ m.amount }}</p>
                </div>
                <div class="as-actions">
                  <span class="as-act as-act--wa">Remind</span>
                  <span class="as-act">Call</span>
                  <span class="as-act">Mark paid</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <figcaption class="as-cap"><strong>1. You see who owes you.</strong> Every morning, with the amount.</figcaption>
      </div>

      <!-- 2. The WhatsApp reminder (member's phone) -->
      <div class="as-item">
        <div class="as-phone" aria-hidden="true">
          <div class="as-screen as-screen--wa">
            <div class="as-wabar">
              <span class="as-wabar__dp"><BrandMark :size="18" /></span>
              <span><b>MemberBook</b><small>Business account</small></span>
            </div>
            <div class="as-wabody">
              <div class="as-bubble">
                <p>Hi {{ k.first }} 👋</p>
                <p>This is a friendly fee reminder from <b>{{ k.business }}</b>.</p>
                <p>{{ k.emoji }} <b>{{ k.what }}</b><br>💰 Amount: <b>{{ k.amount }}</b><br>📅 Due: <b>Today</b></p>
                <p>Tap <b>Pay now</b> below to pay instantly by UPI.</p>
                <p><i>If you have already paid, please ignore this message.</i></p>
                <span class="as-time">9:02 am</span>
                <span class="as-wabtn">Pay now</span>
              </div>
            </div>
          </div>
        </div>
        <figcaption class="as-cap"><strong>2. They get a reminder.</strong> On WhatsApp, with your business name.</figcaption>
      </div>

      <!-- 3. The pay page (member's phone) -->
      <div class="as-item">
        <div class="as-phone" aria-hidden="true">
          <div class="as-screen">
            <div class="as-payhead">
              <small>Pay to</small>
              <b>{{ k.business }}</b>
            </div>
            <div class="as-paybody">
              <p class="as-payamt">{{ k.amount }}</p>
              <p class="as-meta" style="text-align: center;">{{ k.what }} for {{ k.first }}</p>
              <span class="as-paybtn">Pay with any UPI app</span>
              <p class="as-meta" style="text-align: center;">Google Pay, PhonePe, Paytm, BHIM or your bank app</p>
              <div class="as-upi">
                <small>Button not working? Pay to this UPI ID:</small>
                <span>{{ k.upi }}</span>
              </div>
              <span class="as-paid">I have paid</span>
            </div>
          </div>
        </div>
        <figcaption class="as-cap"><strong>3. They pay your UPI.</strong> The money goes straight to your bank, not through us.</figcaption>
      </div>
    </div>
    <p class="as-note">Sample screens from the MemberBook app, with made-up members and a made-up business.</p>
  </figure>
</template>

<script setup lang="ts">
/**
 * Three phone screens that show the product on public pages: the owner's Fees due
 * list, the WhatsApp reminder a member gets (REMINDER_V2_BODY in
 * server/utils/whatsapp-cloud.ts) and the pay link page (app/pages/pay/[token].vue).
 * Drawn in HTML so they stay sharp and light; every name, amount and UPI ID is
 * made up, and the caption says so. Keep the wording in step with those screens.
 */
const props = withDefaults(defineProps<{ kind?: "gym" | "library" | "tuition" }>(), { kind: "gym" });

const KINDS = {
  gym: {
    label: "gym",
    business: "Shakti Fitness",
    people: "members",
    first: "Rahul",
    emoji: "🏋️",
    what: "Monthly membership renewal",
    amount: "₹1,200",
    upi: "shaktifitness@upi",
    overdueTotal: "₹2,400",
    soonTotal: "₹4,800",
    rows: [
      { name: "Rahul Verma", plan: "Monthly", when: "2 days late", amount: "₹1,200" },
      { name: "Priya Nair", plan: "Monthly", when: "4 days late", amount: "₹1,200" },
    ],
  },
  library: {
    label: "library",
    business: "Saraswati Study Library",
    people: "students",
    first: "Anjali",
    emoji: "📚",
    what: "Monthly seat fee",
    amount: "₹800",
    upi: "saraswatilibrary@upi",
    overdueTotal: "₹1,600",
    soonTotal: "₹2,400",
    rows: [
      { name: "Anjali Kumari", plan: "Full day seat", when: "2 days late", amount: "₹800" },
      { name: "Rohit Yadav", plan: "Full day seat", when: "6 days late", amount: "₹800" },
    ],
  },
  tuition: {
    label: "coaching centre",
    business: "Bright Future Classes",
    people: "students",
    first: "Aarav",
    emoji: "🎓",
    what: "Monthly tuition fee",
    amount: "₹1,500",
    upi: "brightfuture@upi",
    overdueTotal: "₹3,000",
    soonTotal: "₹4,500",
    rows: [
      { name: "Aarav Sharma", plan: "Class 10 batch", when: "2 days late", amount: "₹1,500" },
      { name: "Sneha Patil", plan: "Class 10 batch", when: "5 days late", amount: "₹1,500" },
    ],
  },
} as const;

const k = computed(() => KINDS[props.kind]);
</script>

<style scoped>
.app-screens { margin: 0; }
.app-screens__row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(16px, 3vw, 36px);
  align-items: start;
}
@media (max-width: 860px) {
  .app-screens__row {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    gap: 16px;
    padding: 4px 4px 12px;
    margin: 0 calc(-1 * var(--pad-gut, 20px));
    padding-left: var(--pad-gut, 20px);
    padding-right: var(--pad-gut, 20px);
    scrollbar-width: thin;
  }
  .as-item { flex: 0 0 min(74vw, 270px); scroll-snap-align: center; }
}

.as-item { min-width: 0; }
.as-phone {
  max-width: 280px;
  margin: 0 auto;
  background: var(--ink, #13232B);
  border-radius: 34px;
  padding: 9px;
  box-shadow: var(--shadow-lift);
}
.as-screen {
  height: 470px;
  background: #F8FAFC;
  border-radius: 26px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  font-family: var(--font-body);
  color: #1E293B;
  text-align: left;
}
.as-cap { margin-top: 14px; text-align: center; color: var(--ink-2); font-size: 14px; line-height: 1.45; max-width: 280px; margin-left: auto; margin-right: auto; }
.as-cap strong { color: var(--ink); display: block; font-size: 15px; }
.as-note { margin-top: 18px; text-align: center; font-size: 12.5px; color: var(--ink-3); }

/* Owner app */
.as-appbar { background: #FFFFFF; border-bottom: 1px solid #E2E8F0; padding: 22px 14px 10px; }
.as-appbar__brand { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-size: 12px; color: #1E293B; }
.as-body { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.as-title { font-weight: 800; font-size: 17px; margin: 0; color: #1E293B; }
.as-sub { font-size: 10.5px; color: #475569; margin: -4px 0 0; line-height: 1.35; }
.as-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.as-stat { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 10px; padding: 7px 8px; display: flex; flex-direction: column; }
.as-stat span { font-size: 9.5px; color: #475569; }
.as-stat strong { font-size: 15px; color: #1E293B; }
.as-stat em { font-style: normal; font-size: 9.5px; color: #475569; }
.as-tabs { display: inline-flex; gap: 2px; background: #F1F5F9; border-radius: 8px; padding: 3px; font-size: 10.5px; width: fit-content; }
.as-tabs b, .as-tabs span { padding: 4px 8px; border-radius: 6px; }
.as-tabs b { background: #FFFFFF; box-shadow: 0 1px 2px rgba(15, 23, 42, .08); font-weight: 600; }
.as-tabs span { color: #475569; }
.as-tabs i { font-style: normal; color: #64748B; }
.as-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 9px 10px; }
.as-card__top { display: flex; justify-content: space-between; gap: 8px; }
.as-name { margin: 0; font-weight: 600; font-size: 12px; }
.as-meta { margin: 2px 0 0; font-size: 10px; color: #475569; }
.as-amt { margin: 0; font-weight: 700; font-size: 13px; }
.as-actions { display: flex; gap: 4px; border-top: 1px solid #F1F5F9; margin-top: 7px; padding-top: 6px; }
.as-act { font-size: 10px; font-weight: 600; color: #334155; padding: 3px 7px; border-radius: 99px; background: #F1F5F9; }
.as-act--wa { background: #DCFCE7; color: #166534; }

/* WhatsApp */
.as-screen--wa { background: #ECE5DD; }
.as-wabar { background: #075E54; color: #FFFFFF; padding: 22px 12px 10px; display: flex; align-items: center; gap: 8px; }
.as-wabar__dp { width: 28px; height: 28px; border-radius: 99px; background: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; }
.as-wabar b { display: block; font-size: 12.5px; }
.as-wabar small { display: block; font-size: 9.5px; opacity: .85; }
.as-wabody { padding: 14px 10px; }
.as-bubble { background: #FFFFFF; border-radius: 0 10px 10px 10px; padding: 9px 10px 0; font-size: 11.5px; line-height: 1.4; color: #111B21; box-shadow: 0 1px 1px rgba(0, 0, 0, .08); position: relative; }
.as-bubble p { margin: 0 0 7px; }
.as-time { display: block; text-align: right; font-size: 9px; color: #667781; margin: -4px 0 6px; }
.as-wabtn { display: block; border-top: 1px solid #E9EDEF; text-align: center; color: #027EB5; font-weight: 600; padding: 8px 0; margin: 0 -10px; }

/* Pay page */
.as-payhead { background: var(--color-primary-600, #0F766E); color: #FFFFFF; padding: 26px 16px 14px; }
.as-payhead small { display: block; font-size: 10.5px; opacity: .9; }
.as-payhead b { font-size: 16px; }
.as-paybody { padding: 16px 14px; display: flex; flex-direction: column; gap: 10px; }
.as-payamt { margin: 6px 0 0; text-align: center; font-size: 28px; font-weight: 800; color: #1E293B; }
.as-paybtn { display: block; text-align: center; background: var(--color-primary-600, #0F766E); color: #FFFFFF; border-radius: 12px; padding: 11px; font-weight: 600; font-size: 13px; }
.as-upi { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 8px 10px; }
.as-upi small { display: block; font-size: 9.5px; color: #475569; }
.as-upi span { font-family: var(--font-mono); font-size: 11px; color: #1E293B; }
.as-paid { display: block; text-align: center; border: 1px solid #CBD5E1; border-radius: 12px; padding: 8px; font-size: 12px; font-weight: 500; color: #334155; }
</style>
