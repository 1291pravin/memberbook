/**
 * Daily at 09:00 IST: create this month's bill for businesses whose free month
 * on a paid add-on is over, plus renewal bills for prepaid add-ons (WhatsApp
 * reminders) that run out within a few days. Owners see them on /dashboard/add-ons.
 */
export default defineTask({
  meta: {
    name: "addons:billing",
    description: "Create monthly bills for paid add-ons after the free month",
  },
  async run() {
    const result = await generateAddOnBills();
    // Referral rewards first, so a free month earned today stops a renewal bill.
    const referrals = await grantReferralRewards();
    const renewals = await generatePrepaidRenewals();
    const extras = await generateExtraReminderBills();
    const lapses = await generateLapseNotices();
    console.log(`[addons:billing] created=${result.created} businesses=${result.businesses} prepaidRenewals=${renewals} referralRewards=${referrals} extraReminderBills=${extras} lapseNotices=${lapses}`);
    return { result: `created ${result.created} bills, ${renewals} prepaid renewals, ${referrals} referral rewards, ${lapses} lapse notices` };
  },
});
