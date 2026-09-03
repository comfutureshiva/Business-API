import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

/**
 * The AI Accounts Clerk (Session 4 agent-spec.ts, realised).
 *
 * Design invariant: the LLM PHRASES, the system SUPPLIES FACTS.
 * Amounts/dates/links are injected here from the DB and verified present-and-
 * unchanged in the model output before anything is persisted or sent.
 *
 * This scaffold wires the decision policies and tool boundary; the actual LLM
 * calls are behind `callLlm()` (stubbed) so an engineer drops in the provider.
 */
@Injectable()
export class ClerkService {
  private readonly log = new Logger(ClerkService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Prioritise: expected-value-of-contact score (agent-spec collectionPriority). */
  collectionPriority(inv: {
    amountDue: number; daysOverdue: number; trustScore: number;
    hasBrokenPromise: boolean; remindersSentRecently: number;
  }): number {
    const amount = Math.log10(1 + inv.amountDue);
    const urgency = Math.min(inv.daysOverdue, 90) / 90;
    const risk = (100 - inv.trustScore) / 100;
    const promise = inv.hasBrokenPromise ? 0.5 : 0;
    const fatigue = -0.3 * inv.remindersSentRecently;
    return 2.0 * amount + 1.5 * urgency + 1.0 * risk + promise + fatigue;
  }

  /** Next escalation level from days overdue (1 nudge → 2 firm → 3 final). */
  nextEscalationLevel(daysOverdue: number): 1 | 2 | 3 {
    if (daysOverdue >= 7) return 3;
    if (daysOverdue >= 3) return 2;
    return 1;
  }

  /**
   * Draft a reminder. Facts are injected by the caller and MUST appear verbatim.
   * Returns null if the fact-integrity check fails (message rejected → redraft).
   */
  async draftReminder(input: {
    invoiceId: string;
    escalationLevel: 1 | 2 | 3;
    language: string;
    facts: { customerName: string; amount: string; number: string; dueDate: string; payUrl: string };
  }): Promise<{ body: string; rationale: string } | null> {
    const draft = await this.callLlm('draft', input);
    if (!this.factsIntact(draft.body, input.facts)) {
      this.log.warn(`Fact-integrity check failed for invoice ${input.invoiceId}; rejecting draft`);
      return null;
    }
    if (!this.toneWithinBounds(draft.body)) {
      this.log.warn(`Tone-bounds check failed for invoice ${input.invoiceId}; rejecting draft`);
      return null;
    }
    return draft;
  }

  /** Hard guardrail: the exact money + due date strings must appear unchanged. */
  private factsIntact(body: string, facts: { amount: string; dueDate: string }): boolean {
    return body.includes(facts.amount) && body.includes(facts.dueDate);
  }

  /** Tone bounds: no threats/shaming/ALL CAPS (Session 4 guardrails). */
  private toneWithinBounds(body: string): boolean {
    const banned = [/legal action/i, /court/i, /\bshame\b/i];
    const shouty = body.replace(/[^A-Z ]/g, '').length > body.length * 0.6;
    return !shouty && !banned.some((re) => re.test(body));
  }

  /** Classify an inbound reply. DISPUTE/ABUSE/OPT_OUT force a hard stop upstream. */
  async classifyReply(_messageId: string, text: string): Promise<{
    intent: 'PROMISE_TO_PAY' | 'ALREADY_PAID' | 'QUESTION' | 'DISPUTE' | 'ABUSE_OR_ANGER' | 'OPT_OUT' | 'OTHER';
    sentiment: 'positive' | 'neutral' | 'negative';
  }> {
    // Stub: replace with small-model classification (temperature 0).
    const t = text.toLowerCase();
    if (/(stop|unsubscribe|do not message)/.test(t)) return { intent: 'OPT_OUT', sentiment: 'negative' };
    return { intent: 'OTHER', sentiment: 'neutral' };
  }

  /** Whether THIS customer has earned auto-pilot (agent-spec AUTONOMY_POLICY). */
  isAutopilotEligible(c: {
    autopilot: boolean; trustScore: number; approvedUnedited: number; disputesInLast10: number;
  }): boolean {
    return (
      c.autopilot &&
      c.trustScore >= 60 &&
      c.approvedUnedited >= 3 &&
      c.disputesInLast10 === 0
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async callLlm(_kind: 'draft' | 'classify' | 'brief' | 'nlq', _input: unknown): Promise<{ body: string; rationale: string }> {
    // TODO: wire the configured LLM provider (strong model for draft/nlq, small for classify/brief).
    // Returns a deterministic placeholder so the pipeline is exercisable end-to-end in dev.
    const f = (_input as { facts?: { amount: string; dueDate: string; payUrl: string } })?.facts;
    return {
      body: f
        ? `Namaste 🙏 Your payment of ${f.amount} (due ${f.dueDate}) is pending. Pay via UPI: ${f.payUrl}`
        : 'ok',
      rationale: 'placeholder draft (LLM provider not yet wired)',
    };
  }
}
