import type { Currency } from "@/lib/money/currency";
import type { DealStatus, MilestoneStatus } from "@/lib/deal-state";
import type { FeePayer, FeeRule } from "@/lib/fees";

export type UserRole = "buyer" | "provider";
export type ProviderCategory = "influencer" | "ugc_video" | "design" | "web_dev" | "photography";
export type AudienceTag = "AL" | "XK" | "DIASPORA";
export type SocialPlatform = "instagram" | "tiktok" | "youtube" | "facebook";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type DealKind = "campaign" | "milestone_project" | "escrow_link";

export interface ProfileRow {
  id: string;
  role: UserRole | null;
  display_name: string;
  locale: "sq" | "en";
  onboarded_at: string | null;
  created_at: string;
}

export interface ProviderProfileRow {
  user_id: string;
  slug: string;
  headline: string;
  bio: string;
  category: ProviderCategory;
  audience_tags: AudienceTag[];
  city: string | null;
  avatar_path: string | null;
  reliability_score: number;
  completed_deals: number;
  is_verified: boolean;
  published: boolean;
}

export interface SocialAccountRow {
  id: string;
  provider_id: string;
  platform: SocialPlatform;
  handle: string;
  url: string;
  followers: number | null;
  bio_code: string;
  status: ReviewStatus;
}

export interface PackageRow {
  id: string;
  provider_id: string;
  title: string;
  description: string;
  deliverables: string[];
  turnaround_days: number;
  revision_cap: number;
  price_cents: number;
  currency: Currency;
  active: boolean;
}

export interface DealRow {
  id: string;
  slug: string;
  kind: DealKind;
  buyer_id: string | null;
  provider_id: string;
  package_id: string | null;
  created_by: string;
  title: string;
  summary: string;
  currency: Currency;
  fee_rule: FeeRule;
  fee_payer: FeePayer;
  subtotal_cents: number;
  platform_fee_cents: number;
  buyer_fee_cents: number;
  provider_fee_cents: number;
  total_buyer_payable_cents: number;
  provider_net_payout_cents: number;
  status: DealStatus;
  deadline_at: string | null;
  terms_locked_at: string | null;
  terms_hash: string | null;
  payment_due_at: string | null;
  funded_at: string | null;
  created_at: string;
}

export interface MilestoneRow {
  id: string;
  deal_id: string;
  position: number;
  title: string;
  description: string;
  amount_cents: number;
  provider_net_cents: number;
  platform_fee_cents: number;
  status: MilestoneStatus;
  revision_count: number;
  revision_cap: number;
  review_window_hours: number;
  due_at: string | null;
  live_url: string | null;
  delivered_at: string | null;
  auto_release_at: string | null;
  released_at: string | null;
}

export interface BriefRow {
  deal_id: string;
  platform: SocialPlatform;
  format: { type: string; count: number }[];
  required_tags: string[];
  required_links: string[];
  posting_deadline: string;
  draft_approval_required: boolean;
  live_window_hours: number;
}

export interface DeliverableRow {
  id: string;
  milestone_id: string;
  kind: "draft" | "final" | "live_proof";
  version: number;
  storage_path: string | null;
  live_url: string | null;
  note: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface InstructionRow {
  id: string;
  deal_id: string;
  rail: "IPSA" | "SEPA";
  reference_code: string;
  currency: Currency;
  amount_cents: number;
  status: "pending" | "receipt_uploaded" | "confirmed" | "expired" | "cancelled";
  expires_at: string;
  receipt_path: string | null;
  receipt_uploaded_at: string | null;
  bank_transaction_id: string | null;
  confirmed_at: string | null;
}

export interface DisputeRow {
  id: string;
  deal_id: string;
  milestone_id: string | null;
  opened_by: string;
  opened_by_role: "buyer" | "provider";
  reason: string;
  status: "open" | "resolved";
  resolution: "RELEASED" | "REFUNDED" | "SPLIT_SETTLED" | null;
  provider_amount_cents: number | null;
  buyer_amount_cents: number | null;
  resolution_note: string | null;
  opened_at: string;
}

export interface MessageRow {
  id: number;
  sender_id: string;
  body: string;
  attachment_path: string | null;
  created_at: string;
}

export interface EventRow {
  id: number;
  milestone_id: string | null;
  from_status: string;
  to_status: string;
  actor_role: "buyer" | "provider" | "admin" | "system";
  note: string | null;
  created_at: string;
}

/** Result shape every server action returns to its form. */
export type ActionState = { ok: true; message?: string } | { ok: false; error: string } | null;
