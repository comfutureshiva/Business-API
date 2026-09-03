# BusinessOS AI — what's built so far

A working slice of the BusinessOS vision, running on real data. Started as the
"get paid" wedge and has grown, module by module, into a small business
operating system. Everything below is live in the app (`app.html`) against the
NestJS + Prisma + PostgreSQL backend.

## Modules live today

| Module | What it does |
|---|---|
| **AI Dashboard** ("Good Morning" brief) | Home screen: greeting, total to collect, collected today, overdue, an AI recommendation of who to chase first, expected this week, new customers, low-stock alerts. |
| **AI Assistant** | Ask in plain English — "How is my business today?", "Who owes me the most?", "How much is overdue?" — answered from real data. |
| **Collections** | Who owes what, overdue-first. One-tap "Mark paid" closes the bill, drops the total, cancels its reminders. |
| **Reminders** | AI-drafted WhatsApp reminders shown for review; approve-and-send. |
| **Customers** | List + full customer detail (their bills, payments, outstanding, trust score). |
| **Add a bill** | Record money a customer owes; new customers auto-created; overdue bills auto-draft a reminder. |
| **Quotations** | Create a quote, convert it to a bill when accepted → flows into collections. |
| **Inventory** | Products + stock with low-stock alerts (feed the morning brief); +Add / −Sell adjustments. |
| **Expenses & profit** | Record spending by category; a live "this month" net card (collected − spent). |

## The core loop, end to end

Quote → accept → **Bill** → AI drafts a **Reminder** → approve & send → **Mark paid** →
the money reconciles everywhere (customer, dashboard, profit) → **Ask** the AI how you're doing.

## Under the hood (already real)

- Multi-tenant PostgreSQL with Row-Level Security (database-enforced isolation)
- JWT auth + role-based access (OWNER / MANAGER / ACCOUNTANT / VIEWER)
- Tenant context via an interceptor + AsyncLocalStorage
- The AI clerk's decision logic (prioritisation, escalation, guardrails) from the design docs

## Deliberately stubbed (needs your paid accounts / API keys)

- Real WhatsApp sending (Meta / a BSP)
- Real UPI payment capture (a payment provider)
- A live LLM for the assistant's phrasing (works today with built-in logic; upgrades cleanly)
- OCR of the paper ledger

## Not built yet (roadmap, from the vision)

Suppliers · Purchases · Employees / Payroll · Pending-quotations & upcoming-payments
brief lines · Marketing / automation · Reports & analytics · the other AI employees.

## Run it

See `README.md`. In short: start Postgres + Redis (Homebrew), `npm run start:dev`,
then open `app.html`. After any schema change, run `npx prisma migrate dev` and
`npm run db:rls`.
