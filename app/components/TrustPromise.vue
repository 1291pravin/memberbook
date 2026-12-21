<template>
  <div class="trust">
    <div class="trust__head">
      <span class="eyebrow">{{ eyebrow }}</span>
      <h2>{{ title }}</h2>
      <p>{{ lead }}</p>
    </div>
    <div class="trust__grid">
      <article v-for="p in points" :key="p.title" class="trust__card">
        <span class="trust__icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="p.icon" /></svg>
        </span>
        <h3>{{ p.title }}</h3>
        <p>{{ p.text }}</p>
      </article>
    </div>
    <p class="trust__foot">
      Read exactly what we keep and why in our <NuxtLink to="/privacy">privacy policy</NuxtLink><template v-if="showAboutLink">, or see <NuxtLink to="/about">who we are</NuxtLink></template>.
      <template v-if="whatsappDisplay"> Questions first? WhatsApp us at <a :href="whatsappHref">{{ whatsappDisplay }}</a>.</template>
      <template v-else-if="email"> Questions first? Email <a :href="`mailto:${email}`">{{ email }}</a>.</template>
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * "Can I trust you with my register?" Owners hesitate to hand their member list
 * to a company they don't know. Every line here must stay true: sample reminder
 * before typing anything (quick-add), sample members (Settings), export
 * (members/payments export), deletion within 30 days (privacy page), money to the
 * owner's own UPI (pay page). Check before changing.
 */
withDefaults(defineProps<{ eyebrow?: string; title?: string; lead?: string; showAboutLink?: boolean }>(), {
  eyebrow: "Your data, your money",
  title: "Try it before you trust us with anything.",
  lead: "Handing your register to a company you've never heard of is a big ask. So you don't have to, until you're happy.",
  showAboutLink: true,
});

const { whatsappDisplay, whatsappLink, email } = useSupport();
const whatsappHref = computed(() => whatsappLink());

const points = [
  {
    title: "Look around first",
    text: "Sign up free and see the exact reminder your members would get. Send a sample to your own WhatsApp, or load made-up sample members, before you add anyone real.",
    icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  },
  {
    title: "Your register stays yours",
    text: "Only you and the staff you add can see your members and fees. We never sell or share their phone numbers with anyone.",
    icon: "M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3zm-3 9 2 2 4-4",
  },
  {
    title: "Take it with you any time",
    text: "Download your members and payments as an Excel (CSV) file whenever you like. Want to leave? Ask us and we delete your business within 30 days.",
    icon: "M12 4v11m0 0-4-4m4 4 4-4M5 20h14",
  },
  {
    title: "Money goes straight to you",
    text: "Members pay your own UPI ID. MemberBook never holds or touches your fees, and the Free plan never asks for a card.",
    icon: "M3 7h18v10H3zM3 11h18M7 15h3",
  },
];
</script>

<style scoped>
.trust__head { max-width: 760px; }
.trust__head h2 { font-size: var(--fs-h2); color: var(--ink); margin-top: 16px; }
.trust__head p { margin: 18px 0 0; color: var(--ink-2); font-size: var(--fs-lead); line-height: 1.45; max-width: 58ch; }
.trust__grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gap-card, 20px); margin-top: 40px; }
@media (max-width: 1040px) { .trust__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .trust__grid { grid-template-columns: 1fr; } }
.trust__card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px; display: flex; flex-direction: column; gap: 10px; }
.trust__card h3 { font-size: 20px; color: var(--ink); margin: 0; }
.trust__card p { margin: 0; color: var(--ink-2); font-size: 14.5px; line-height: 1.5; }
.trust__icon { width: 40px; height: 40px; border-radius: 12px; background: var(--accent-soft); color: var(--accent-2); display: inline-flex; align-items: center; justify-content: center; }
.trust__foot { margin-top: 26px; color: var(--ink-2); font-size: 14.5px; }
.trust__foot a { color: var(--accent-2); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
</style>
