# Bridge: a trusted route from developer ideas to enterprise problems in Kenya

Working name: Bridge (repository `ianondieki/second-brain`). Status: working prototype, demo-ready, not launched.

---

## 1. Summary

Kenyan developers build solutions to real problems, then struggle to reach the organisations that have those problems. Organisations (telcos, SACCOs, universities, county governments, NGOs) struggle to find credible local solutions and have no safe way to look at unsolicited ideas. Today the meeting happens through cold email, personal contacts and tenders, and neither side can see whether the other responds, keeps promises or respects confidentiality.

Bridge is a hosted platform that sits between the two sides. A developer publishes a problem–solution proposal and gets timestamped evidence of what was submitted and when. An organisation describes what it looks for once, and a scout agent reads the repository and emails a digest. Every deal then runs through one shared tracker that both sides see, with reminders tied to real deadlines.

The central design rule: **plain code decides, the language model only words, scores within bounds, or explains.** Every state change, deadline, send and gate is deterministic and tested. No agent can sign, send or commit anyone to anything.

---

## 2. Key question

> **How can an unknown developer and a cautious enterprise start a deal, in a market with weak idea protection and low trust, without either side having to trust the other first?**

Sub-questions the project tests:

1. Does evidence-plus-controlled-disclosure (hash, trusted timestamp, NDA-gated access, per-viewer log) give developers enough confidence to publish ideas they would otherwise keep private?
2. Does a shared, tamper-evident tracker with visible deadlines make enterprises respond, and make non-response visible?
3. Can an AI research and scout layer that is cited, bounded and human-approved surface relevant problems and proposals without creating spam, leaks or false claims?

---

## 3. Idea

### 3.1 Two sides, one record

| Side | What they do on Bridge |
|---|---|
| Developer | Publishes a proposal to a central repository in two layers (public teaser, confidential full detail). Tags target organisations. Sees trending problems per niche and county, gets explained "what to pursue" recommendations, tracks each deal, receives reminders. |
| Enterprise | Has a verified profile in a directory by niche. Configures a scout agent through a form. Receives an emailed digest, reviews, declines or expresses interest. Posts Problem Briefs. Sees the same tracker as the developer. |
| Platform staff | Admin console: claims, moderation, research approval, disputes, billing, audit log. |

Launch scope is Kenya only (47 counties), with two seeded wedge niches (Microfinance and SACCOs; Higher Education) and 10–20 concierge-onboarded anchor organisations.

### 3.2 Core mechanisms

1. **Tiered disclosure.** Tier 1 is a public teaser (the problem and *what* the solution does, never *how*). Tier 2 is the full proposal, released only when one server-side check passes: verified organisation, authorised reviewer with MFA, signed master terms, per-person per-proposal evaluation NDA, and an owner grant. Tier 3 is the deal room, for the two parties only.
2. **Honest authorship evidence.** Publishing registers a version: canonical manifest, SHA-256, server signature, RFC 3161 trusted timestamp, authorship certificate with a public `/verify` page. The certificate states plainly that it is evidence of what was submitted and when, and is not a patent, a copyright registration or protection against independent development. Every Tier-2 view is logged and watermarked to the viewer.
3. **Research agent.** Produces cited Problem Cards per niche and region from an allowlist of official sources (tenders, regulators, statistics office, county plans, filings, major news). Every quote is checked verbatim in code. A human moderator must approve every card.
4. **Scout agent.** The organisation fills a form (niches, counties, keywords, budget band, minimum fit). A pipeline of SQL filters, embeddings, a cheap model screen and a rubric model scores proposals. It reads Tier 1 only and never Tier 2. The digest is rendered by code from a fixed template.
5. **KUCCPS-style engagement tracker.** One proposal and one organisation form one engagement, run through a state machine of about 14 stages from Submitted to Closed. Stages that need both parties use dual endorsement, as in the Kenyan university placement system. Deadlines count Kenyan business days. Both sides see one hash-chained, append-only event log. Internal notes can never change state. A public entity gets an extra procurement-route stage.
6. **Transparent recommender.** Ten visible features (semantic fit, niche, region, skills, trend, evidence confidence, market pull, crowding, track record, freshness) feed a hybrid score with "Why" chips and a Pursue / Consider / Not now chip. It never claims "profitable" and never predicts revenue.
7. **Reminders for both sides.** The engine of the original local tool, reused: deterministic rules decide whether and when to nudge, and the model only words the message, with a plain fallback when the model is down.

### 3.3 Principles that shape every design decision

Plain code over model judgement; no "theft-proof" claims (enforced by a CI copy lint); a human accepts, declines or signs every commitment; no spam and no false affiliation (unclaimed organisations are never emailed proposal content); privacy by design under the Kenya Data Protection Act 2019; no custody of funds; one tracker both parties see; a simple, mobile-first, accessible interface.

---

## 4. Data

### 4.1 Data the platform holds

| Data | Source | Handling |
|---|---|---|
| Proposals, versions, attachments | Developers | Tier 1 public to signed-in users and scouts. Tier 2 encrypted per proposal, readable only by a few database roles, after the access check. Attachments virus-scanned. |
| Provenance records | Generated at publish | Manifest hash, signature, trusted timestamp, evidence stored under object lock. Names resolved at render time, not stored in the evidence. |
| Organisation directory | Public registers (CA licensees, CBK, SASRA, CUE, TVETA, county governments, ministries, PBO registry) | Public organisational data only. Each row stores source URL, retrieval date and official domains. No personal emails, no logos. Unclaimed organisations are labelled "listed from public information, not affiliated". |
| Problem Cards | Research agent from allowlisted sources, plus verified organisation Briefs | Cited, quotes verified in code, human-approved, stale after 12 months. No personal data about private individuals. |
| Engagement events | Both parties | Append-only, hash-chained, anchored with a trusted timestamp. Personal text kept outside the chain so erasure does not break verification. |
| Signals (views, saves, scout matches, interest) | Platform activity | Stored as ids, enums and salted hashes for trend scoring. Anti-gaming rules: one event per account per item per day, burst detection, a minimum of three distinct actors before "Trending" shows. |
| Impressions and outcomes | Recommender logging | Logged from day one to train and evaluate the ranker. Profiling has an opt-out. |
| Billing records | Payment providers | Subscriptions only. Callbacks never activate anything alone. Card data never reaches platform servers. |

### 4.2 Data discipline

- **No training on idea content.** Tier-2 text goes to no runtime model unless the owner opts in for a named purpose, with the default off.
- **Isolation.** Row-level security on every organisation-scoped table; cross-organisation analytics read only a separate aggregate table.
- **Retention and rights.** Retention schedule, export within 72 hours, erasure with legal-hold exceptions, and registered evidence retained when a proposal is "deleted" (the UI says so before confirming).
- **Locality.** Hosting in AWS af-south-1 behind Cloudflare, built on plain Postgres and S3 so it can move to a Kenyan data centre for government clients.

### 4.3 Data for evaluation

The prototype runs entirely on fictional demo data and a provisional directory built from public registers. Evaluation sets (injection, originality, ranker personas, progress reporter) may be synthetic. Research, scout and judge labels need human-supplied or human-approved gold data, and release is blocked on them (gate G-EVAL). This is a real limit: until those labels exist, quality thresholds are provisional.

---

## 5. Tools

### 5.1 Stack

| Layer | Choice |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 async, Alembic |
| Data | PostgreSQL 16 with pgvector (data, vectors, job queue and sessions in one store), row-level security |
| Jobs | Procrastinate (Postgres-backed), scheduled in Africa/Nairobi time |
| Agents | LangGraph with Postgres checkpoints |
| Frontend | Next.js App Router, TypeScript, Tailwind, shadcn/ui; typed client generated from the OpenAPI file |
| Models | Anthropic models through one adapter (Haiku for screening and batch, Sonnet for research and scoring, Opus for calibrated judging), with per-tenant cost caps, a global cap and a kill switch. Embeddings with `BAAI/bge-m3`, self-hosted and multilingual including Swahili. |
| Evidence | RFC 8785 canonical JSON, SHA-256, Ed25519 signing, RFC 3161 trusted timestamps, hash-chained audit log |
| Integrations | Postmark (email), Daraja M-Pesa and Paystack (payments), WhatsApp Cloud API (later), GitHub App (read-only), each behind an interface with a fake used in tests |
| Delivery | Docker Compose, Terraform, GitHub Actions on an egress-blocked runner, public demo image |

### 5.2 The local companion that started it

The repository began as a single-user tool that scans local project folders each morning, sends a read-only investigator agent into folders that went cold, and emails and WhatsApps a digest. It is kept unchanged. Its ideas moved into the platform: the rule that code decides whether to send and the model only words the message; the read-only, secret-redacting tool design; the once-a-day guard (now a database constraint); and the "agent proposes, human confirms" pattern.

### 5.3 How it is built and checked

- Orchestrated build in phases against a written spec, with 59 traceable requirement ids mapped to acceptance criteria and a script that checks the mapping.
- Specialist sub-agents (backend, frontend, integrations, AI, migrations, reviewers, security reviewer), adversarial review on every pull request, and a mandatory security review on authentication, tenancy, billing, provenance and engagements.
- Scorecard recorded at the M2 milestone (2026-10-01): about 4,150 backend tests, 1,252 frontend tests, 162 end-to-end tests at 360 px and 1440 px with accessibility checks and no violations, coverage 98% overall, Lighthouse mobile performance 98–99 and accessibility 100, every route under a 150 KB gzipped JavaScript budget. Later rounds (P18 to P28) added design, features and a public demo; these figures are from M2 and later numbers should be re-measured before quoting.
- Evaluation gates written into the spec: citation validity 100%, injection recall at least 0.95 with at most 2% false positives, scout precision at 10 of at least 0.7, and others. These are provisional until human gold labels exist.

---

## 6. What is new?

An honest answer separates what is a design contribution from what is only competent engineering. The claims below come from reading this repository. I did not survey competing products, so "no one else does this" is **not** claimed and should be checked before submission.

| # | What is new | Why it matters |
|---|---|---|
| 1 | **A two-sided market built around trust-before-contact for ideas.** Disclosure is staged (teaser, NDA-gated full text, deal room), and every release of a full proposal is logged, watermarked and shown to the owner in a "Who has seen this" panel. | Existing channels (cold email, tenders, general job and freelance boards) give an inventor no record of who saw what. |
| 2 | **Evidence, not a promise.** Trusted timestamp, signed manifest, public verify page, and a CI lint that bans claims such as "theft-proof". | It states what a platform can actually deliver under Kenyan law (the Copyright Act protects expression, not ideas) and so is defensible. |
| 3 | **A KUCCPS-style dual-endorsement tracker for deals.** One state machine drives the stepper, API guards, role matrix, reminders and notifications; both parties see identical event JSON; non-response is visible and counts against an organisation's score. | It turns an invisible, one-sided wait into a shared, deadline-driven process, in a form Kenyan users already know from university placement. |
| 4 | **Constrained agents with no side-effecting tools.** Scouts and research read allowlisted data; code renders the digest; quoted spans are verified; Tier-2 text never enters a prompt without per-purpose consent; prompt-injection is tested as an acceptance criterion. | Most agent products give models broad tools. Here the safety property is structural, not a prompt instruction. |
| 5 | **Cited, human-approved problem discovery tied to proposals.** Problem Cards come from official Kenyan sources, link to proposals, and feed trend and gap scoring ("Opportunity Gap": hot problems with fewer than three proposals). | Developers get a reason-backed answer to "what is worth building", with sources, instead of a guess. |
| 6 | **A recommender that refuses to overclaim.** Transparent weights, "Why" and "Why not" chips, a Pursue / Consider / Not now chip computed in code, and a ban on revenue predictions. A learning-to-rank model activates only past stated data thresholds. | It is useful on day one and honest about what it cannot know. |
| 7 | **Built for Kenya's rules.** Business-day deadlines with gazetted holidays, M-Pesa and eTIMS in the billing design, public-entity procurement route (PPADA 2015, PPP Act 2021), Data Protection Act 2019 consents, a legal gate before Tier 2 and deals go live, and no custody of funds. | Generic marketplaces do not model these steps. |
| 8 | **An unusually auditable build process.** Requirements, acceptance criteria, reviews and decisions are traceable in the repository. | Reviewers can check the claims in this document against code and tests. |

---

## 7. So what?

### 7.1 For developers

- A dated, verifiable record of authorship for each submitted version, and a log of who viewed the full proposal.
- A direct, tracked route to named organisations, with the other side's deadlines visible and a clear end state (decline, expiry, close) instead of silence.
- Sourced guidance on which problems are open and crowded, free at the basic level (3 active proposals, 5 tags per proposal on the free plan).

### 7.2 For organisations

- A safe intake for outside ideas: agreed terms first, only the people who signed can read full text, and every view is logged.
- A scout that does the reading and sends a short, scored, explained digest instead of an inbox of unsolicited pitches.
- A single tracker, reminders and (for public bodies) a recorded procurement route that supports audit.

### 7.3 For the market and the project owner

- Shorter, more visible path from problem to funded pilot, and a public, comparable record of how responsive organisations are (shown only after enough eligible interactions, to avoid unfair scores).
- A defensible business: developer Free and Pro tiers, organisation tiers from free to Growth, KES pricing as placeholders until a pricing gate, with no per-submission fee and no custody of funds.
- A reusable pattern for other markets: staged disclosure, constrained agents, a shared state machine.

### 7.4 How we would know it worked (proposed measures)

These are proposals for the pilot, not results.

| Question | Measure |
|---|---|
| Do developers publish ideas they would otherwise hold back? | Share of onboarded developers who publish at least one proposal; share of proposals with Tier-2 detail attached. |
| Do organisations respond? | Median days to first response; share of tagged proposals that reach Under Review within 10 business days; expiry rate. |
| Does the scout save time? | Digest open rate; "Not relevant" feedback rate; precision at 10 against human labels. |
| Does the evidence matter? | Certificate verifications; disputes opened and resolved with an evidence pack. |
| Does it lead to work? | Engagements reaching Contact Made, NDA Signed and Closed per cohort. |
| Is the AI safe and cited? | Citation validity (target 100%), injection recall, zero Tier-2 leaks in red-team tests. |

---

## 8. Risks and limits

1. **Idea protection is limited by law.** Evidence and traceability help in a dispute but do not stop independent development or misuse. Copy and marketing must keep to the approved wording.
2. **Cold start.** A two-sided market needs both sides. The plan is a narrow wedge (two niches, 10–20 concierge-onboarded organisations, Growth free for 90 days) rather than a broad launch.
3. **Legal gate not yet passed.** A Kenyan advocate must review all templates, the data controller registration and a data protection impact assessment must be done, and sub-processor agreements signed. Tier 2 and deals stay off in production until then. The templates in the repository are placeholders.
4. **Prototype evidence only.** Figures above are from a prototype on fictional data. There is no production traffic, no real organisation onboarded and no human-labelled gold data yet.
5. **Model quality and cost.** Scout, research and judge quality thresholds are provisional until gold labels exist. Cost is bounded by caps and a kill switch, but real spend is unmeasured.
6. **Trust in the platform itself.** The staff break-glass access, key custody and records-custodian role need real governance before launch.
7. **No competitor survey in this document.** The "what is new" claims should be tested against existing platforms before the proposal goes out.

---

## 9. Next steps

1. Sign the open gates and decisions recorded in `docs/platform/GATES.md` and `DECISIONS-NEEDED.md` (legal review, hosting for the public demo, pricing).
2. Supply human-labelled gold data (G-EVAL) for the research, scout and ranker evaluations.
3. Run a concierge pilot with the anchor organisations in the two wedge niches and measure section 7.4.
4. Complete the hardening phase (security audit, edge proxy limits, load and restore drills).
5. Re-measure the quality scorecard on the current head and update section 5.3.

---

## Appendix: where each claim lives in the repository

| Topic | File |
|---|---|
| Mission and scope | `docs/spec/01-mission.md` |
| Principles | `docs/spec/04-principles.md` |
| Plans and billing | `docs/spec/05-subscriptions-billing.md` |
| Features and acceptance criteria | `docs/spec/06-feature-modules.md` |
| Stack and data model | `docs/spec/08-architecture-stack-data-model.md` |
| AI runtime, safety and evals | `docs/spec/09-ai-runtime-safety-evals.md` |
| Privacy, security, Kenyan compliance | `docs/spec/10-security-privacy-compliance.md` |
| Build progress and scorecard | `docs/platform/PROGRESS.md` |
| Local companion | `docs/10-project-reminders.md`, `reminder/`, `adviser/` |
