/**
 * After a payment is recorded, ReceiptWhatsAppNudge (in the dashboard layout)
 * tells the owner whether the WhatsApp thank-you receipt is going out, or
 * offers to switch it on with one tap. Pages call show() with the new payment.
 */
export interface ReceiptNudge {
  paymentId: number;
  memberName: string | null;
  /** Changes on every show(), so the same payment can be shown again. */
  key: number;
}

export function useReceiptNudge() {
  const nudge = useState<ReceiptNudge | null>("receipt-nudge", () => null);
  function show(paymentId: number | null | undefined, memberName?: string | null) {
    if (!paymentId) return;
    nudge.value = { paymentId, memberName: memberName?.trim() || null, key: Date.now() };
  }
  function hide() {
    nudge.value = null;
  }
  return { nudge, show, hide };
}
