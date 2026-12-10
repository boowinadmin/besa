import type { EscrowStatus } from "@/domain/escrow/states";

const status: Record<EscrowStatus, string> = {
  DRAFT: "Draft",
  AWAITING_FUNDING: "Awaiting funding",
  FUNDED: "Funded",
  IN_PROGRESS: "In progress",
  DRAFT_SUBMITTED: "Draft submitted",
  DRAFT_APPROVED: "Draft approved",
  DELIVERED_LIVE_WINDOW: "Live, review window open",
  RELEASED: "Released",
  DISPUTED: "Disputed",
  REFUNDED: "Refunded",
  SPLIT_SETTLED: "Split settled",
  CANCELLED: "Cancelled",
};

export const en = {
  meta: {
    title: "BesaEscrow: safe payments for Albanian creators and clients",
    description: "Funds are held safely until the work is delivered.",
  },
  nav: { language: "Language", signIn: "Sign in" },
  home: {
    eyebrow: "Escrow for Albania and the diaspora",
    headline: "Get paid for the work. Pay only for what is delivered.",
    subhead:
      "The buyer funds the deal by bank transfer. We hold the money until the campaign goes live or the work is delivered, then release it to the seller.",
    ctaPrimary: "Start a deal",
    ctaSecondary: "How it works",
    stepsTitle: "How it works",
    steps: [
      { title: "Agree the terms", body: "Price, deliverables and deadline, in one shared deal." },
      { title: "Fund by bank transfer", body: "IPSA in lek or SEPA in euro, with a unique reference code." },
      { title: "Approve and release", body: "Approve the draft, see it live, and the money is released." },
    ],
    feeExampleTitle: "Example",
    feeExampleDeal: "Deal price",
    feeExampleFee: "Platform fee",
    feeExampleTotal: "Buyer pays",
  },
  escrow: { status },
  errors: {
    illegalTransition: "This action is not allowed at this stage of the deal.",
    invalidAmount: "Enter a valid amount.",
  },
};

export type Dictionary = typeof en;
