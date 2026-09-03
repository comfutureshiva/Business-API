/** Central registry of BullMQ queue names (Session 2 queue architecture). */
export const QUEUES = {
  OVERDUE_SCAN: 'overdue-scan',
  AI_DRAFT: 'ai-draft',
  WHATSAPP_SEND: 'whatsapp-send',
  WEBHOOK_INGEST: 'webhook-ingest',
  PAYMENT_RECONCILE: 'payment-reconcile',
  OCR_INGEST: 'ocr-ingest',
  MORNING_BRIEF: 'morning-brief',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
