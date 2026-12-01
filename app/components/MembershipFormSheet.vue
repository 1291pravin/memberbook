<template>
  <!-- One A4 page (794 x 1123 CSS px). Plain CSS with fixed sizes so the PDF matches the preview. -->
  <div class="mf-sheet" :class="{ 'mf-hi': s.hindi }">
    <header class="mf-head">
      <img v-if="s.logo" :src="s.logo" alt="" class="mf-logo">
      <div class="mf-head-text">
        <div class="mf-biz">{{ s.businessName || 'Your Gym Name' }}</div>
        <div v-if="s.address" class="mf-sub">{{ s.address }}</div>
        <div v-if="s.phone" class="mf-sub">{{ L('phone') }}: {{ s.phone }}</div>
        <div class="mf-title">{{ formTitle(s) }}</div>
      </div>
      <div v-if="s.photo" class="mf-photo">{{ L('photo') }}</div>
    </header>

    <div class="mf-row mf-meta">
      <div class="mf-field"><span>{{ L('formNo') }}</span><i /></div>
      <div class="mf-field"><span>{{ L('date') }}</span><i /></div>
    </div>

    <section>
      <h3>1. {{ L('personal') }}</h3>
      <div class="mf-field"><span>{{ L('name') }}</span><i /></div>
      <div v-if="show('dob') || show('gender')" class="mf-row">
        <div v-if="show('dob')" class="mf-field"><span>{{ L('dob') }}</span><i /></div>
        <div v-if="show('gender')" class="mf-field mf-auto">
          <span>{{ L('gender') }}</span>
          <b class="mf-box" />{{ L('male') }}
          <b class="mf-box" />{{ L('female') }}
          <b class="mf-box" />{{ L('other') }}
        </div>
      </div>
      <div class="mf-row">
        <div class="mf-field"><span>{{ L('mobile') }}</span><i /></div>
        <div v-if="show('email')" class="mf-field"><span>{{ L('email') }}</span><i /></div>
      </div>
      <template v-if="show('address')">
        <div class="mf-field"><span>{{ L('address') }}</span><i /></div>
        <div class="mf-field"><i /></div>
      </template>
    </section>

    <section>
      <h3>2. {{ L('membership') }}</h3>
      <div class="mf-plans">
        <span class="mf-label">{{ L('plan') }}:</span>
        <span v-for="(p, i) in plans" :key="i" class="mf-plan">
          <b class="mf-box" />{{ p.name || planDurationLabel(p.months, false) }}<template v-if="formFeeLabel(p.fee)"> ({{ formFeeLabel(p.fee) }})</template>
        </span>
        <span class="mf-plan"><b class="mf-box" />{{ L('other') }} ________</span>
      </div>
      <div class="mf-row">
        <div class="mf-field"><span>{{ L('startDate') }}</span><i /></div>
        <div class="mf-field"><span>{{ L('endDate') }}</span><i /></div>
        <div class="mf-field">
          <span>{{ L('admissionFee') }}</span>
          <i><template v-if="formFeeLabel(s.admissionFee)">{{ formFeeLabel(s.admissionFee) }}</template></i>
        </div>
      </div>
      <div v-if="s.goals" class="mf-plans">
        <span class="mf-label">{{ L('goal') }}:</span>
        <span v-for="g in FITNESS_GOALS" :key="g.key" class="mf-plan"><b class="mf-box" />{{ B(g) }}</span>
      </div>
    </section>

    <section v-show="s.health">
      <h3>{{ n('health') }}. {{ L('health') }}</h3>
      <p class="mf-note">{{ L('healthAsk') }}</p>
      <div class="mf-grid">
        <span v-for="c in HEALTH_CONDITIONS" :key="c.key"><b class="mf-box" />{{ B(c) }}</span>
      </div>
      <div class="mf-field"><span>{{ L('healthOther') }}</span><i /></div>
      <p class="mf-note mf-declare"><b class="mf-box" />{{ L('healthDeclare') }}</p>
    </section>

    <section v-show="s.emergency">
      <h3>{{ n('emergency') }}. {{ L('emergency') }}</h3>
      <div class="mf-row">
        <div class="mf-field"><span>{{ L('emergencyName') }}</span><i /></div>
        <div class="mf-field mf-narrow"><span>{{ L('relation') }}</span><i /></div>
        <div class="mf-field"><span>{{ L('phone') }}</span><i /></div>
      </div>
    </section>

    <section v-show="questions.length">
      <h3>{{ n('more') }}. {{ L('moreDetails') }}</h3>
      <template v-for="(q, i) in questions" :key="i">
        <div v-if="q.type === 'text'" class="mf-field"><span>{{ q.label }}</span><i /></div>
        <div v-else class="mf-plans">
          <span class="mf-label">{{ withColon(q.label) }}</span>
          <span v-for="o in (q.type === 'yesno' ? [L('yes'), L('no')] : choiceOptions(q.options))" :key="o" class="mf-plan"><b class="mf-box" />{{ o }}</span>
        </div>
      </template>
    </section>

    <section>
      <h3>{{ n('rules') }}. {{ L('rules') }}</h3>
      <ol class="mf-rules">
        <li v-for="(r, i) in rules" :key="i">{{ r }}</li>
      </ol>
      <p class="mf-note"><b class="mf-box" />{{ L('consentWhatsapp') }}</p>
      <p class="mf-note"><b class="mf-box" />{{ L('agreeRules') }}</p>
      <div class="mf-row mf-sign">
        <div class="mf-field"><span>{{ L('signature') }}</span><i /></div>
        <div class="mf-field mf-narrow"><span>{{ L('date') }}</span><i /></div>
      </div>
    </section>

    <div v-show="s.officeUse" class="mf-office">
      <div class="mf-office-title">{{ L('officeUse') }}</div>
      <div class="mf-row">
        <div class="mf-field"><span>{{ L('receiptNo') }}</span><i /></div>
        <div class="mf-field"><span>{{ L('amountPaid') }}</span><i /></div>
        <div class="mf-field mf-narrow"><span>{{ L('mode') }}</span><i /></div>
        <div class="mf-field"><span>{{ L('staffSign') }}</span><i /></div>
      </div>
    </div>

    <footer v-if="brand" class="mf-foot">
      Free form from memberbook.in · Let members fill it on their phone and get fee reminders on WhatsApp
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { MembershipFormSettings, FormLabelKey, OptionalField } from "~~/shared/utils/membership-form";
import { FITNESS_GOALS, HEALTH_CONDITIONS, bilingual, choiceOptions, cleanQuestions, formLabel, formFeeLabel, formTitle, planDurationLabel, ruleLines } from "~~/shared/utils/membership-form";

const props = withDefaults(defineProps<{ settings: MembershipFormSettings; brand?: boolean }>(), { brand: true });
const s = computed(() => props.settings);
const L = (key: FormLabelKey) => formLabel(key, s.value.hindi);
const B = (item: { en: string; hi: string }) => bilingual(item, s.value.hindi);
const plans = computed(() => s.value.plans.filter(p => p.name.trim() || Number(p.fee) > 0).slice(0, 6));
const rules = computed(() => ruleLines(s.value.rules).slice(0, 10));
const questions = computed(() => cleanQuestions(s.value.questions));
const withColon = (label: string) => (/[?:]$/.test(label) ? label : `${label}:`);
const show = (field: OptionalField) => !(s.value.hidden ?? []).includes(field);

/** Section numbers shift when optional sections are off. */
function n(section: "health" | "emergency" | "more" | "rules") {
  let i = 3;
  if (section === "health") return i;
  if (s.value.health) i++;
  if (section === "emergency") return i;
  if (s.value.emergency) i++;
  if (section === "more") return i;
  if (questions.value.length) i++;
  return i;
}
</script>

<style scoped>
.mf-sheet {
  width: 794px;
  min-height: 1123px;
  box-sizing: border-box;
  padding: 40px 46px 28px;
  background: #fff;
  color: #111827;
  font-family: Arial, Helvetica, "Noto Sans Devanagari", "Nirmala UI", Mangal, sans-serif;
  font-size: 13px;
  line-height: 1.35;
  display: flex;
  flex-direction: column;
}
.mf-hi { font-size: 12px; }
.mf-head { display: flex; align-items: flex-start; gap: 16px; border-bottom: 2.5px solid #0F766E; padding-bottom: 12px; }
.mf-logo { width: 72px; height: 72px; object-fit: contain; flex-shrink: 0; }
.mf-head-text { flex: 1; min-width: 0; text-align: center; }
.mf-biz { font-size: 26px; font-weight: 800; letter-spacing: 0.3px; text-transform: uppercase; color: #0f172a; line-height: 1.15; }
.mf-sub { font-size: 12px; color: #334155; margin-top: 2px; }
.mf-title { display: inline-block; margin-top: 8px; padding: 3px 14px; background: #0F766E; color: #fff; font-weight: 700; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; border-radius: 3px; }
.mf-photo { width: 92px; height: 112px; border: 1.5px dashed #64748b; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 11px; color: #475569; flex-shrink: 0; padding: 4px; box-sizing: border-box; }
.mf-meta { margin-top: 8px; }
section { margin-top: 12px; }
h3 { font-family: inherit; margin: 0 0 6px; font-size: 13.5px; font-weight: 700; color: #0F766E; text-transform: uppercase; letter-spacing: 0.4px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
.mf-row { display: flex; gap: 18px; }
.mf-row > .mf-field { flex: 1; }
.mf-row > .mf-narrow { flex: 0.6; }
.mf-row > .mf-auto { flex: 1.3; }
.mf-field { display: flex; align-items: flex-end; gap: 6px; min-height: 26px; white-space: nowrap; }
.mf-field > span { color: #1f2937; }
.mf-field > i { flex: 1; border-bottom: 1px solid #475569; height: 18px; font-style: normal; font-weight: 700; padding-left: 4px; min-width: 30px; }
.mf-box { display: inline-block; width: 11px; height: 11px; border: 1.3px solid #334155; border-radius: 2px; margin: 0 4px 0 8px; vertical-align: -1px; }
.mf-field .mf-box:first-of-type { margin-left: 4px; }
.mf-plans { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin: 4px 0 2px; }
.mf-plans .mf-box { margin-left: 4px; }
.mf-label { color: #1f2937; margin-right: 2px; }
.mf-plan { margin-right: 6px; white-space: nowrap; }
.mf-note { margin: 4px 0; }
.mf-note .mf-box { margin-left: 0; }
.mf-declare { margin-top: 6px; }
.mf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 18px; margin: 2px 0 4px; }
.mf-grid .mf-box { margin-left: 0; }
.mf-hi .mf-grid { font-size: 11.5px; }
.mf-rules { list-style: decimal; margin: 2px 0 6px; padding-left: 20px; font-size: 12px; color: #1f2937; }
.mf-hi .mf-rules { font-size: 11.5px; }
.mf-rules li { margin: 1px 0; }
.mf-sign { margin-top: 18px; }
.mf-office { margin-top: 16px; border: 1px dashed #94a3b8; padding: 6px 10px 8px; border-radius: 4px; }
.mf-office-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #475569; }
.mf-foot { margin-top: auto; padding-top: 10px; text-align: center; font-size: 10px; color: #64748b; }
</style>
