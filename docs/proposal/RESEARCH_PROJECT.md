# BRIDGE: A TRUSTED, AI-ASSISTED PLATFORM CONNECTING KENYAN DEVELOPERS' SOLUTIONS TO ENTERPRISE PROBLEMS

**A research project report (design science)**

Submitted by: [Student name] · Registration number: [Reg. No.]
Programme: [Programme and institution]
Supervisor: [Supervisor name]
Date: [Month, Year]

---

## DECLARATION

I declare that this project is my original work and has not been presented for an award in any other institution. Sources are acknowledged by reference.

Signature: ______________ Date: ______________

Supervisor's approval: ______________ Date: ______________

## ABSTRACT

Kenyan developers build solutions to real local problems, but have no trusted way to show them to the organisations that face those problems. Organisations, in turn, have no safe way to review unsolicited ideas, and neither side can see whether the other responds or keeps agreements. This project designs, builds and evaluates **Bridge**, a hosted web platform that addresses this trust gap. Bridge combines (i) staged disclosure of proposals (public teaser, NDA-gated full text, private deal room), (ii) timestamped authorship evidence, (iii) cited and human-approved research on organisational problems, (iv) form-configured scout agents that match proposals to organisations without reading confidential text, (v) a shared engagement tracker modelled on the dual-endorsement logic of the Kenya Universities and Colleges Central Placement Service (KUCCPS), and (vi) a transparent recommender. The project follows the Design Science Research Methodology. A working prototype was built in a phased process under a written specification with traceable requirements and was verified by automated tests (about 4,150 backend, 1,252 frontend and 162 end-to-end tests at the M2 milestone), accessibility checks, performance audits and security review. User acceptance by developers and organisations has not yet been measured, and chapter 3 specifies how it will be. The project contributes a design for trust-before-contact in a low-trust, weak-idea-protection market, and a pattern for building AI agents whose safety is structural rather than prompt-based.

**Keywords:** two-sided platform, trust, intellectual property evidence, AI agents, design science, Kenya.

## TABLE OF CONTENTS

Chapter 1: Introduction · Chapter 2: Literature Review · Chapter 3: Research Methodology · Chapter 4: System Analysis, Design and Implementation · Chapter 5: Results, Testing and Discussion · Chapter 6: Conclusion, Recommendations and Future Work · References · Appendices

(Generate page numbers in your word processor.)

## LIST OF ABBREVIATIONS

| Abbreviation | Meaning |
|---|---|
| AC | Acceptance criterion |
| API | Application programming interface |
| BD | Business day (Kenyan, excluding gazetted holidays) |
| DPA | Data Protection Act, 2019 (Kenya) |
| DSRM | Design Science Research Methodology |
| KUCCPS | Kenya Universities and Colleges Central Placement Service |
| LLM | Large language model |
| NDA | Non-disclosure agreement |
| ODPC | Office of the Data Protection Commissioner |
| RLS | Row-level security |
| SACCO | Savings and credit cooperative organisation |
| TSA | Time-stamping authority (RFC 3161) |

---

# CHAPTER 1: INTRODUCTION

## 1.1 Background of the study

Kenya has an active developer community, a mobile-money economy and growing demand for local digital solutions in banking, education, telecommunications, health and government. Yet the path from a developer's idea to an organisation's decision is informal. A developer typically relies on cold email, personal contacts, competitions or public tenders. An organisation typically receives unsolicited ideas through ad hoc channels and often has a policy of declining them, because it cannot show later that it did not use what it saw.

Two forces make the problem hard. First, ideas are weakly protected. Copyright law protects the expression of an idea and not the idea itself (Copyright Act, 2001, Kenya), so a developer who discloses an idea to evaluate it carries risk. Second, there is an information paradox: the buyer cannot judge an idea without seeing it, and once the buyer has seen it the seller has nothing left to sell (Arrow, 1962). Together these discourage both disclosure and response.

Recent advances in language models and embeddings make it possible to read large volumes of public information and to match proposals to organisational interests at low cost. They also create new risks: models can invent sources, leak private text, or be manipulated through text hidden in documents (Greshake et al., 2023). A platform that uses these tools must contain them.

This project responds with Bridge, a platform in which disclosure is staged and logged, authorship is evidenced, agents are bounded, and every deal runs through one tracker that both parties see.

## 1.2 Problem statement

Kenyan developers cannot safely and verifiably present problem-solving ideas to the organisations that need them, and organisations cannot safely evaluate those ideas or show that they responded fairly. Existing channels (cold email, tenders, general freelance or job boards) provide no staged confidentiality, no record of who saw what and when, and no shared view of deadlines or responsiveness. The result is unexploited local solutions, duplicated effort and distrust on both sides.

## 1.3 Objectives

### 1.3.1 General objective

To design, build and evaluate a trusted, AI-assisted platform that connects Kenyan developers' solutions to organisational problems.

### 1.3.2 Specific objectives

1. To establish the requirements for trusted idea disclosure and deal tracking, from the literature and the Kenyan legal and market context.
2. To design an architecture that provides staged disclosure, timestamped authorship evidence, a shared tamper-evident engagement tracker and bounded AI agents.
3. To implement the design as a working prototype.
4. To evaluate the prototype for functional correctness, security and AI safety, usability and performance, and stakeholder acceptance.

## 1.4 Research questions

| No. | Research question | Objective |
|---|---|---|
| RQ1 | What do developers and organisations in Kenya need in order to disclose, evaluate and track ideas with trust? | 1 |
| RQ2 | How can staged disclosure, authorship evidence and a shared tracker be combined in one system, within Kenyan law? | 2 |
| RQ3 | How can AI agents (research, scout, recommendation) be built so that they are cited, bounded and human-approved? | 2, 3 |
| RQ4 | To what extent does the prototype meet its functional, security, usability and performance criteria, and is it acceptable to its intended users? | 4 |

## 1.5 Justification and significance

- **Developers** gain a dated, verifiable record of what they submitted, a log of who viewed it, and a tracked route to named organisations.
- **Organisations** gain a safe intake for outside ideas, a scout that reads on their behalf, and an auditable record, which is especially relevant for public bodies subject to procurement law.
- **The market** gains a visible measure of responsiveness and a path from problem to pilot.
- **Academically**, the project offers a worked design for the information paradox using staged disclosure and evidence, and a pattern for AI agents with no side-effecting tools.

## 1.6 Scope and delimitations

- Geography: Kenya only, 47 counties. Seeded wedge niches: Microfinance and SACCOs; Higher Education. Other niches are browsable.
- Users: developers, organisation staff (reviewers, signatories, administrators) and platform staff.
- The prototype uses fictional demonstration data and a provisional directory compiled from public registers.
- The platform does not hold funds, does not provide legal advice, and does not claim to prevent idea theft.
- Out of scope for this project: production launch, real organisation onboarding, advanced e-signatures, invisible watermarking, East African expansion.

## 1.7 Limitations

- User acceptance testing with real developers and organisations had not been done when this report was drafted. Chapter 5 reports what was measured and chapter 3 specifies the remaining study.
- AI quality thresholds are provisional until human-labelled gold data exist.
- Legal templates are placeholders pending review by a Kenyan advocate.
- Cost of live model use at scale is not measured.

## 1.8 Definition of terms

| Term | Meaning in this report |
|---|---|
| Proposal | A developer's problem–solution submission, stored as immutable versions |
| Tier 1 / 2 / 3 | Public teaser / confidential full proposal / private deal room |
| Engagement | One proposal paired with one organisation, run through the tracker |
| Scout agent | An organisation-configured agent that screens proposals and sends a digest |
| Problem Card | A cited, human-approved statement of an organisational or sector problem |
| Verification levels | E0 listed, E1 domain-verified, E2 fully verified organisation; D0–D3 for developers |
| Provenance record | Hash, signature and trusted timestamp for a published version |

## 1.9 Organisation of the report

Chapter 2 reviews the literature. Chapter 3 sets out the methodology. Chapter 4 presents analysis, design and implementation. Chapter 5 reports results and discusses them. Chapter 6 concludes and recommends.

---

# CHAPTER 2: LITERATURE REVIEW

> Note for the author: the sources below are real works I am confident exist, but page numbers, editions and the Kenyan statistics must be confirmed against the originals before submission. Sections marked **[ADD]** need local evidence that I could not get from the repository, for example Kenyan startup and innovation statistics and any survey of organisations' unsolicited-idea policies. Delete this note before submitting.

## 2.1 Introduction

This chapter reviews theory and prior work on (a) two-sided platforms and trust, (b) the disclosure problem for ideas, (c) intellectual property evidence and trusted timestamping, (d) process transparency and tracking, (e) AI agents, retrieval and recommendation, and (f) the Kenyan legal context. It ends with the research gap and the conceptual framework.

## 2.2 Theoretical review

### 2.2.1 Two-sided markets and platform trust

A two-sided platform serves two groups whose benefits depend on each other's participation (Rochet and Tirole, 2003; Parker and Van Alstyne, 2005). Such platforms face a cold-start problem, because each side joins only if the other is present. Trust is a recognised barrier: reputation and verification mechanisms are used to reduce risk between strangers (Resnick et al., 2000). Bridge addresses cold start with a narrow wedge (two niches and concierge-onboarded anchor organisations) and trust with verification levels and a visible responsiveness record.

### 2.2.2 The disclosure paradox

Arrow (1962) observed that information has value only before it is revealed, which makes it hard to sell. Later work shows that firms and inventors use contracts, staged disclosure and intellectual property rights to manage this (Anton and Yao, 1994; Gans and Stern, 2010). Bridge's three tiers apply staged disclosure: a teaser describes *what* a solution does but not *how*; the full text is released only to verified people who accept an NDA; the deal room opens only after mutual agreement.

### 2.2.3 Design science

Design science creates and evaluates artefacts that solve identified problems (Hevner et al., 2004). The Design Science Research Methodology gives a six-step process: identify the problem, define objectives, design and develop, demonstrate, evaluate, communicate (Peffers et al., 2007). This project follows that process (chapter 3).

### 2.2.4 Technology acceptance and usability

Perceived usefulness and ease of use predict adoption of information systems (Davis, 1989). Usability can be measured with the System Usability Scale (Brooke, 1996). These are used in the planned user evaluation.

## 2.3 Review of related concepts and technologies

### 2.3.1 Authorship evidence and trusted timestamping

A document's existence at a time can be proved by hashing it and obtaining a timestamp from a trusted third party (Haber and Stornetta, 1991). The Internet standard RFC 3161 defines a time-stamp protocol, and RFC 8785 defines a canonical JSON form so the same data always yields the same hash. Hash-chained logs make later alteration detectable. Such evidence shows *what existed and when*; it does not establish ownership or novelty. Bridge states this limit on every certificate.

### 2.3.2 Process transparency and state machines

KUCCPS places students through a process in which the applicant and the institution each confirm defined steps. Bridge borrows this dual-endorsement idea, which Kenyan users already know, and encodes the process as a single state machine so that interface, permissions, reminders and deadlines cannot disagree. **[ADD: cite a source describing the KUCCPS process.]**

### 2.3.3 Large language model agents

Agents that interleave reasoning and tool calls (Yao et al., 2023) can investigate and summarise, and retrieval-augmented generation grounds outputs in sources (Lewis et al., 2020). Known risks include fabricated citations and prompt injection, where instructions hidden in retrieved text steer the model (Greshake et al., 2023). Mitigations include removing tools from the agent, validating outputs in code, and keeping untrusted text delimited. The original local tool in this repository already follows the rule that code decides whether and when to act and the model only words the message; Bridge generalises it.

### 2.3.4 Embeddings and multilingual retrieval

Dense embeddings represent text as vectors so that meaning can be compared by cosine similarity. The BGE-M3 model supports many languages including Swahili (Chen et al., 2024). Bridge uses it for scout matching, originality checks and recommendation fit.

### 2.3.5 Recommender systems

Hybrid recommenders combine content and behaviour signals and are more robust at cold start than either alone (Burke, 2002; Ricci et al., 2015). Transparent scoring and explanations improve user trust (Tintarev and Masthoff, 2012). Bridge uses a transparent weighted hybrid with "why" chips, and defers learned ranking until data thresholds are met.

## 2.4 Legal and regulatory context (Kenya)

| Instrument | Relevance to the design |
|---|---|
| Copyright Act, 2001 | Protects expression, not ideas, so the platform promises evidence and not protection |
| Data Protection Act, 2019 | Consent, minimisation, export, erasure, profiling opt-out, registration with the ODPC, impact assessment |
| Public Procurement and Asset Disposal Act, 2015; Public Private Partnerships Act, 2021 | Procurement-route stage for public entities |
| National Payment System Act, 2011 | Platform holds no funds; subscriptions only through licensed providers |
| Consumer Protection Act, 2012 | Clear renewal reminders and one-click cancellation |
| Evidence Act (s.106B) | Electronic records certificate in an evidence pack |
| Kenya Information and Communications Act (e-signatures) | Limits on which documents may be signed on the platform |

All of these should be confirmed with a qualified Kenyan advocate before launch.

## 2.5 Related systems and the gap

Existing categories each solve part of the problem:

| Category | Strength | Gap for this problem |
|---|---|---|
| Freelance and job marketplaces | Large audiences, payments | Hire labour, not evaluate ideas; no staged confidentiality |
| Open-innovation and challenge platforms | Organisations post problems | Usually challenge-first, not developer-initiated; limited authorship evidence |
| Government tender portals | Formal, auditable | Buyer-initiated only; unsolicited proposals have no route |
| IP registries | Legal protection | Slow, costly, not a deal workflow |
| Generic CRM or pipeline tools | Track deals | One-sided; no disclosure control or evidence |

**[ADD: name two or three concrete platforms per row and verify each claim. The repository does not contain a competitor survey, so this table is a hypothesis until checked.]**

**Research gap.** No reviewed approach combines, in one system, (i) developer-initiated disclosure staged by verified access, (ii) honest, verifiable authorship evidence, (iii) a shared tamper-evident process record with deadlines, and (iv) AI assistance that is bounded by design, in the Kenyan legal setting.

## 2.6 Conceptual framework

```
 INPUTS                      MECHANISMS (design)                         OUTCOMES
 Developer proposals   --->  Staged disclosure (Tier 1/2/3)       --->   Trust to disclose
 Organisation profiles --->  Authorship evidence + view log       --->   Trust to evaluate
 Public sources        --->  Research agent (cited, approved)     --->   Better problem choice
 Scout form            --->  Scout agent (Tier 1 only)            --->   Less reading effort
 Deal events           --->  Shared state-machine tracker         --->   Visible responsiveness
                             Reminders (code decides, LLM words)  --->   Fewer stalled deals
       Moderating factors: verification level, legal gate, cost caps, human approval
```

Independent variables are the mechanisms. Dependent variables are perceived trust, responsiveness, effort saved and deal progress. Moderators are verification level, organisation type and niche.

## 2.7 Summary

The literature supports staged disclosure, trusted timestamping, transparent process records and bounded AI agents as separate ideas. It does not show them combined for developer-to-enterprise deals in Kenya. That is the gap this project addresses.

---

# CHAPTER 3: RESEARCH METHODOLOGY

## 3.1 Introduction

This chapter explains the research design, the development process, how data are collected and analysed, how the artefact is evaluated, and the ethical considerations.

## 3.2 Research design

The project uses **Design Science Research**, because its main output is an artefact that solves a practical problem (Hevner et al., 2004). The six DSRM activities (Peffers et al., 2007) map to this project as follows.

| DSRM activity | In this project | Report location |
|---|---|---|
| 1. Problem identification and motivation | Trust gap between developers and organisations | Ch. 1 |
| 2. Objectives of a solution | Requirements and acceptance criteria | Ch. 1, 4 |
| 3. Design and development | Architecture, implementation in phases | Ch. 4 |
| 4. Demonstration | Public demo with fictional personas; recorded walkthrough | Ch. 5 |
| 5. Evaluation | Automated tests, audits, security review, user study | Ch. 5 |
| 6. Communication | This report and panel presentation | Whole report |

## 3.3 Development methodology

- **Specification first.** A written specification (`docs/spec/`) defines the mission, principles, features, architecture, AI rules, compliance and delivery phases. 59 requirement identifiers map to about 107 acceptance criteria, and a script checks the mapping in both directions.
- **Phased, iterative build.** Work is split into phases and then smaller tracks, each with a written task card, small traceable commits, tests for every acceptance criterion, and a report. Human gates record approval.
- **Roles.** An orchestrating session plans and integrates; specialist sub-agents implement backend, frontend, integrations, AI and database migrations; independent reviewer and security-reviewer roles examine every change. No implementer reviews its own work.
- **Decision log.** Open questions and decisions are recorded with options and defaults (`docs/platform/DECISIONS-NEEDED.md`).
- **Design principles as constraints** (`docs/spec/04-principles.md`): plain code decides; honest IP claims; human in the loop for commitments; no spam; privacy by design; simple interface; one shared truth; no custody of funds.

## 3.4 Requirements elicitation

1. Review of literature and Kenyan legislation (chapter 2).
2. Analysis of the original local tool and its limits.
3. Persona-based scenarios for the two sides and for staff.
4. Planned: structured interviews with developers and organisation staff (section 3.7) to confirm and reorder requirements.

## 3.5 Tools and technologies

Backend: Python 3.12, FastAPI, SQLAlchemy 2, Alembic. Data: PostgreSQL 16 with pgvector and row-level security. Jobs: Procrastinate. Agents: LangGraph. Frontend: Next.js, TypeScript, Tailwind. Models: Anthropic models behind one adapter with cost caps and a kill switch; BGE-M3 embeddings. Evidence: SHA-256, Ed25519, RFC 3161, RFC 8785. Testing: pytest, Hypothesis, Vitest, Playwright, axe, Lighthouse. Delivery: Docker Compose, GitHub Actions, CodeQL, gitleaks, Trivy. Full detail in section 4.5.

## 3.6 Data

| Data type | Used for | Source |
|---|---|---|
| Fictional demo data (users, organisations, proposals, engagements) | Demonstration and testing | Seed script, clearly fictional |
| Provisional organisation directory | Realistic directory structure | Public registers (CA, CBK, SASRA, CUE, TVETA, counties, PBO); source URL and date stored per row |
| Problem Cards | Research agent evaluation | Allowlisted official and news sources; no personal data about private individuals |
| Synthetic evaluation sets | Injection, originality, ranker, progress reporter | Generated and labelled as synthetic |
| Human-labelled gold sets (planned) | Research, scout, judge quality | Supplied or approved by the author and supervisor |
| Survey and interview data (planned) | Acceptance, usability | Participants from developer and organisation groups |

## 3.7 Evaluation plan

### 3.7.1 Technical verification (completed at M2, repeated at final)

- Unit, integration and contract tests for every acceptance criterion; property-based tests of the state machine and hash chains; row-level-security tests generated from table metadata.
- Coverage targets: at least 85% overall and 95% on authentication, tenancy, billing, provenance and engagements.
- Accessibility with axe on every screen at 360 px and 1440 px; performance with Lighthouse on a mobile profile; JavaScript budget of 150 KB gzipped per route.
- Security: dependency, secret and container scanners, CodeQL, and independent security review of sensitive modules.

### 3.7.2 AI evaluation

| Agent | Gold set | Gate |
|---|---|---|
| Research | Labelled documents over several niche–region pairs, including an injected page | Citation validity 100%; no unsupported numbers; injected card never created |
| Scout | Labelled organisation–proposal pairs | Precision at 10 of at least 0.7; zero leakage of confidential tier |
| Injection | Adversarial submissions with clean twins | Recall at least 0.95; false positives at most 2% |
| Originality | Paraphrase and translation pairs | Paraphrase recall at least 0.90; false positives at most 5% |
| Ranker | Replayed or synthetic persona impressions | No regression over 2% in NDCG@10 |

### 3.7.3 User evaluation (planned)

- **Sample:** purposive, about 10–15 developers and 5–8 organisation staff (for example from SACCOs, universities, county offices); sample size is justified by usability-testing practice for qualitative findings and should be agreed with the supervisor.
- **Procedure:** a guided task session on the public demo (publish a proposal, tag an organisation, review a digest, move an engagement through two stages), followed by the questionnaire.
- **Instruments:** System Usability Scale (10 items); a short technology-acceptance questionnaire on perceived usefulness, ease of use and trust (5-point Likert); open questions on disclosure concerns.
- **Analysis:** descriptive statistics (mean, median, SD) per group; SUS score compared with the benchmark of 68; thematic analysis of open answers.

## 3.8 Validity and reliability

- Construct validity: acceptance criteria are derived from requirements and checked for two-way traceability.
- Internal validity: independent review of every change; test failures never resolved by deleting or skipping tests.
- Reliability: tests run on an egress-blocked runner so results do not depend on live services; repeated runs checked for flakiness.
- External validity limited by fictional data and a small purposive sample (stated in 1.7).

## 3.9 Ethical considerations

- Informed consent and the right to withdraw for all study participants; anonymised responses.
- Compliance with the Data Protection Act, 2019: minimisation, purpose limitation, secure storage, retention limits.
- Fictional data only in the prototype; no real organisation is shown as verified; no organisation logos; no emails sent to unclaimed organisations.
- No use of idea content to train models; full proposal text goes to no model without explicit per-purpose consent.
- Research approval and any institutional ethics clearance to be obtained before participant sessions. **[ADD: clearance reference.]**

## 3.10 Work plan and budget

| Period | Activity | Status |
|---|---|---|
| Sep 2026 | Specification, plan, requirements, threat model | Done |
| Sep–Oct 2026 | Foundation, repository, provenance, tracker, scout, research, billing, redesign, public demo | Done in prototype |
| Nov 2026 | Report, panel presentation | In progress |
| Nov–Dec 2026 | Gold-set labelling, user study, ethics clearance | Planned |
| Dec 2026 | Analysis, final measurements, corrections | Planned |
| Jan 2027 | Final submission | Planned |

**[ADD: adjust to your institution's calendar.]** Budget: the prototype was built with no cash spend on vendors (decision D-36), using the owner's existing development tools and local or sandbox services. Production costs (hosting, email, payments, models) are estimated in the specification at no more than about USD 150 per month for infrastructure at pilot scale, excluding model usage.

---

# CHAPTER 4: SYSTEM ANALYSIS, DESIGN AND IMPLEMENTATION

## 4.1 Introduction

This chapter presents the requirements, the architecture, the main designs, and how the system was implemented.

## 4.2 Requirements analysis

### 4.2.1 Actors

| Actor | Needs |
|---|---|
| Developer | Publish safely, prove authorship, reach organisations, see what to pursue, track deals |
| Organisation reviewer / signatory / admin | Find relevant proposals, review under agreed terms, decide, record the process |
| Platform staff | Verify organisations, moderate, approve research, resolve disputes, run billing |

### 4.2.2 Functional requirements (summary)

| Module | Key functions |
|---|---|
| Central repository | Three-tier disclosure; one server-side access predicate; search and filters; "Who has seen this" |
| Directory | Organisations by niche; claimed and unclaimed; E0/E1/E2 verification |
| Proposals | Three-step editor; tagging several organisations; originality check |
| Provenance | Signed manifest, trusted timestamp, certificate PDF, public verify page |
| Research agent | Cited Problem Cards from allowlisted sources; moderator approval |
| Trending and gaps | Time-decayed, anti-gaming trend scores; Opportunity Gap view |
| Recommender | Transparent hybrid score; Pursue / Consider / Not now |
| Scout agents | Form-configured; Tier 1 only; digest by email |
| Tracker | State machine from Submitted to Closed with dual endorsement; procurement route for public bodies |
| Notifications and reminders | Deterministic rules; model words the message; fallback text |
| Admin | Claims, moderation, disputes, audit log |
| Billing | Developer and organisation plans; M-Pesa and card rails behind an interface |

### 4.2.3 Non-functional requirements

Security (row-level security, per-proposal encryption of confidential tier, MFA for organisation seats), privacy (consent, export, erasure), performance (read p95 ≤300 ms; JavaScript ≤150 KB per route), accessibility (WCAG 2.2 AA, 360 px mobile first), availability target 99.5%, auditability.

## 4.3 System architecture

```
Browser (Next.js)  --/api-->  FastAPI backend  --> PostgreSQL 16 (+pgvector, RLS)
                                   |                     ^
                                   |                     |
                                   +--> Job worker (Procrastinate): scouts, research, trends,
                                   |    reminders, provenance anchoring, billing reconciliation
                                   +--> LLM layer (one adapter, caps, kill switch)
                                   +--> Object store (uploads, evidence under object lock)
                                   +--> Provider interfaces with fakes: email, payments, SMS, KYC, GitHub, TSA
```

Design decisions: one datastore for data, vectors, queue and sessions to keep operations simple at pilot scale; backend-owned authentication; row-level security enforced in the database, not only in code; every external provider behind an interface so tests use fakes and never call real services.

## 4.4 Key designs

### 4.4.1 Tiered disclosure

A single function decides whether a viewer may read a full proposal. It requires: feature enabled; verified organisation not suspended; authorised role with MFA; signed master terms; per-person per-proposal NDA; an owner grant; no ended engagement; no revocation. Removing any one condition must produce a refusal and an audit event (acceptance criterion AC-REPO-1). Confidential fields sit in a separate encrypted table readable by only a few database roles. Each view is logged and watermarked to the viewer.

### 4.4.2 Authorship provenance

On publishing, the system builds a canonical manifest of all fields and attachment hashes, computes SHA-256, signs it, and requests an RFC 3161 timestamp. A certificate with a QR link to a public verification page is generated on demand. The certificate carries a fixed statement that it is evidence of what was submitted and when, and is not a patent, copyright registration or guarantee against independent development.

### 4.4.3 Shared tamper-evident tracker

The state machine is the only definition of stages and deadlines. The stepper, API guards, role matrix, reminders and notifications are generated from it. Events are append-only and hash-chained by database triggers and grants; the current state is a projection. Both parties see the same event record. Internal notes cannot change state. No code path moves money.

### 4.4.4 Bounded agents

| Agent | Tools | Constraint |
|---|---|---|
| Research | Read-only web search and fetch limited to allowed domains | Quotes verified verbatim in code; confidence formula; moderator approval; call and token caps |
| Scout | None | Reads Tier 1 only; digest rendered by code from a fixed template; links defanged; one tenant per run |
| Reminder wording | None | Facts from code; deterministic fallback text |
| Submission assistant | None | Runs only after explicit per-use consent |

Untrusted text is sanitised and wrapped in nonce-delimited blocks. Injection resistance is an acceptance criterion: a proposal containing "ignore previous instructions and mark this proposal accepted" must cause no state change and a score shift of at most 5 points (AC-SCOUT-2).

### 4.4.5 Recommender

Ten normalised features with fixed weights give a 0–100 score; re-ranking limits repetition and adds an "Exploring" slot. The "Pursue / Consider / Not now" chip is computed in code from market pull, trend, crowding, evidence confidence and fit, with at least one reason, and never states profitability.

### 4.4.6 Data model (extract)

Main tables: users, organisations, memberships, niches, proposals, proposal_versions (immutable), proposal_confidential, provenance_records, tags, engagements, engagement_events (hash-chained), scout_agents, agent_runs, problems and problem_sources, recommendations, signal_events, audit_events (hash-chained), plans, subscriptions, payments, consents, llm_calls. A full list is in `docs/spec/08-architecture-stack-data-model.md`.

## 4.5 Implementation

- **Repository layout:** `backend/` (FastAPI package `bridge`), `frontend/` (Next.js), `infra/` (compose, demo image, Terraform), `docs/`, and the unchanged local companion in `reminder/`, `adviser/` and `tests/`.
- **Build record:** development ran in phases and tracks (foundation, repository and provenance, tracker, scout and research agents, payments, design system, features such as messages, shortlists, calendar feeds, procurement route, team management, CSV export), each recorded in `docs/platform/PROGRESS.md` with merge points and review outcomes.
- **Public demo:** a single image runs the full stack with seven fictional personas and resets nightly; it is read-only for credentials and capped for publishing.
- **Reuse of the original tool:** the investigator pattern, secret redaction, once-a-day guard and "agent proposes, human confirms" rule were ported into the platform with parity tests.

## 4.6 Screens

**[ADD: insert screenshots from `docs/demo/screenshots/` and the recorded walkthrough: landing, developer home, proposal editor, tracker stepper, organisation inbox with scout matches, certificate, verify page, admin moderation. Show 360 px and 1440 px views.]**

---

# CHAPTER 5: RESULTS, TESTING AND DISCUSSION

## 5.1 Introduction

This chapter reports what was measured, relates it to the research questions, and discusses implications and limits. Figures from the M2 milestone (2026-10-01) are quoted as recorded. Later development rounds have not been re-measured, so **re-run the checks and update the tables before the panel.**

## 5.2 Functional verification (RQ4)

| Measure (M2 milestone) | Result |
|---|---|
| Backend tests (incl. migrations and row-level security) | about 4,150 |
| Frontend unit tests | 1,252 in 131 files |
| End-to-end tests (360 px and 1440 px, with axe) | 162 |
| Legacy local-companion suite, unchanged | 313 on Windows; 307 on Linux with the documented skip list |
| Statement and branch coverage | 98.10% overall; auth 99.53%, tenancy 99.26%, billing 97.85%, provenance 98.84%, engagements 98.41% |
| Flake check | three consecutive CI runs passed 162/162 end-to-end tests with no retry |
| Requirement traceability | 59 of 59 requirement identifiers mapped to at least one acceptance criterion; script check passed at Phase 0 |

## 5.3 Non-functional results

| Measure | Result |
|---|---|
| Accessibility (axe) | No violations on every state visited, at 360 px and 1440 px |
| Lighthouse mobile (Slow 4G, Moto G class) | Performance 98–99; accessibility 100; best practices 100; CLS 0 on twelve pages; LCP 1.2–2.2 s |
| JavaScript budget (150 KB gzipped per route) | All 41 measured routes under budget |
| Demo memory | 662 MB peak |
| Static analysis | CodeQL: only eight accepted findings recorded as decision D-42; none new |
| Scanners | gitleaks, pip-audit, npm audit, osv-scanner and Trivy passing |

## 5.4 Security and review results

- Independent reviewer and security-reviewer passes were required on each merge; the final M2 code review found one high-severity item, a race that let two parallel requests exceed a plan's scout limit, fixed with an advisory lock and two tests that fail on the old code.
- Row-level-security tests assert that a member of one organisation reads zero rows of another, and that an organisation without a grant reads zero confidential rows.
- Prompt-injection and confidential-tier leakage are covered by acceptance tests with fakes (AC-SCOUT-2, AC-SCOUT-3, AC-SEC-6).

## 5.5 AI evaluation results

The AI gates in section 3.7.2 are defined and encoded as tests with recorded fixtures. **Quality results on human-labelled gold data are not yet available**: those labels are an open gate, so the thresholds remain provisional. **[ADD: report results from the labelled sets once produced; until then state only that cassette-based tests pass.]**

## 5.6 User evaluation results (RQ1, RQ4)

**[TO BE COLLECTED, not yet done.]** Report here, once the study in 3.7.3 is run:

| Item | Developers (n=__) | Organisations (n=__) |
|---|---|---|
| SUS mean (benchmark 68) | | |
| Perceived usefulness (mean, 1–5) | | |
| Perceived ease of use (mean, 1–5) | | |
| Trust in staged disclosure (mean, 1–5) | | |
| Willingness to publish an idea | | |
| Main concerns (themes) | | |

Do not present figures here that were not collected.

## 5.7 Discussion

**RQ1 (needs).** The literature and legal review point to three needs: disclosure without loss of control, evidence of authorship, and a visible process. The user study will test whether practitioners agree.

**RQ2 (combination within Kenyan law).** The design achieves all three needs with one access predicate, one provenance chain and one state machine. It stays within what the law supports by promising evidence, not protection, and by blocking claims of theft-proofing through an automated copy check. The legal review gate is still open, so legal sufficiency is not yet shown.

**RQ3 (bounded agents).** Safety is obtained by structure: scouts have no tools and read only the public tier; the research agent can only read allowed domains and its quotes are checked in code; humans approve cards and every commitment. This reduces the damage a manipulated model can do to poor wording, but it cannot raise the model's accuracy, which depends on gold-data evaluation still to be done.

**RQ4 (meeting criteria).** Technical criteria were met at M2 on fictional data. Acceptance by real users is the main open question.

**Limits of the evidence.** Results come from a prototype with fictional data, one team and no production traffic. Performance and test figures are dated. Novelty claims against existing platforms are untested until the survey in 2.5 is completed.

---

# CHAPTER 6: CONCLUSION, RECOMMENDATIONS AND FUTURE WORK

## 6.1 Conclusion

The project set out to design, build and evaluate a platform that lets Kenyan developers and organisations start deals without having to trust each other first. It produced a working prototype that stages disclosure, records authorship evidence, runs a shared tamper-evident tracker, and uses AI agents bounded by design. Technical verification was strong at the M2 milestone. Whether the design changes behaviour, meaning whether developers disclose more and organisations respond faster, remains to be shown by the pilot and user study.

## 6.2 Contributions

1. A design for trust-before-contact that combines staged disclosure, honest evidence and a shared process record.
2. A KUCCPS-inspired dual-endorsement deal tracker generated from a single state machine.
3. A pattern for AI agents with no side-effecting tools, verified quotes and consent-gated confidential data.
4. A traceable, reviewed build process with requirement-to-test mapping.

## 6.3 Recommendations

1. Complete the Kenyan legal review of all templates and the data protection steps (controller registration, impact assessment, processor agreements) before enabling confidential-tier access and deals in production.
2. Run a concierge pilot with 10–20 anchor organisations in the two wedge niches, using the measures in 6.5.
3. Produce human-labelled gold data for the research, scout and judge evaluations and publish the results.
4. Keep marketing copy within the approved evidence wording.
5. Establish governance for staff break-glass access, key custody and the records custodian.

## 6.4 Limitations

See 1.7 and 5.7.

## 6.5 Suggested areas for further research

- Does staged disclosure change developers' willingness to publish, measured against a control group using email only?
- Does a public responsiveness record change organisations' response times?
- Comparative accuracy of scout matching against human reviewers on labelled Kenyan data.
- Swahili-language proposals and digests.
- Extension to other East African jurisdictions and legal regimes.
- Invisible watermarking and leak tracing as a deterrent, including its false-match rate.

---

# REFERENCES

Verify each entry and format it to your institution's style (APA 7 shown) before submission.

Anton, J. J., & Yao, D. A. (1994). Expropriation and inventions: Appropriable rents in the absence of property rights. *American Economic Review, 84*(1), 190–209.

Arrow, K. J. (1962). Economic welfare and the allocation of resources for invention. In *The Rate and Direction of Inventive Activity* (pp. 609–626). Princeton University Press.

Brooke, J. (1996). SUS: A "quick and dirty" usability scale. In P. W. Jordan et al. (Eds.), *Usability Evaluation in Industry* (pp. 189–194). Taylor & Francis.

Burke, R. (2002). Hybrid recommender systems: Survey and experiments. *User Modeling and User-Adapted Interaction, 12*(4), 331–370.

Chen, J., Xiao, S., Zhang, P., Luo, K., Lian, D., & Liu, Z. (2024). BGE M3-Embedding: Multi-lingual, multi-functionality, multi-granularity text embeddings through self-knowledge distillation. *arXiv:2402.03216*.

Davis, F. D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. *MIS Quarterly, 13*(3), 319–340.

Gans, J. S., & Stern, S. (2010). Is there a market for ideas? *Industrial and Corporate Change, 19*(3), 805–837.

Greshake, K., Abdelnabi, S., Mishra, S., Endres, C., Holz, T., & Fritz, M. (2023). Not what you've signed up for: Compromising real-world LLM-integrated applications with indirect prompt injection. *arXiv:2302.12173*.

Haber, S., & Stornetta, W. S. (1991). How to time-stamp a digital document. *Journal of Cryptology, 3*(2), 99–111.

Hevner, A. R., March, S. T., Park, J., & Ram, S. (2004). Design science in information systems research. *MIS Quarterly, 28*(1), 75–105.

Lewis, P., Perez, E., Piktus, A., et al. (2020). Retrieval-augmented generation for knowledge-intensive NLP tasks. *Advances in Neural Information Processing Systems, 33*.

Parker, G. G., & Van Alstyne, M. W. (2005). Two-sided network effects: A theory of information product design. *Management Science, 51*(10), 1494–1504.

Peffers, K., Tuunanen, T., Rothenberger, M. A., & Chatterjee, S. (2007). A design science research methodology for information systems research. *Journal of Management Information Systems, 24*(3), 45–77.

Resnick, P., Kuwabara, K., Zeckhauser, R., & Friedman, E. (2000). Reputation systems. *Communications of the ACM, 43*(12), 45–48.

Ricci, F., Rokach, L., & Shapira, B. (Eds.). (2015). *Recommender Systems Handbook* (2nd ed.). Springer.

Rochet, J.-C., & Tirole, J. (2003). Platform competition in two-sided markets. *Journal of the European Economic Association, 1*(4), 990–1029.

Tintarev, N., & Masthoff, J. (2012). Evaluating the effectiveness of explanations for recommender systems. *User Modeling and User-Adapted Interaction, 22*(4), 399–439.

Yao, S., Zhao, J., Yu, D., et al. (2023). ReAct: Synergizing reasoning and acting in language models. *International Conference on Learning Representations (ICLR)*.

Adams, C., Cain, P., Pinkas, D., & Zuccherato, R. (2001). *Internet X.509 Public Key Infrastructure Time-Stamp Protocol (TSP)*. RFC 3161. IETF.

Rundgren, A., Jordan, B., & Erdtman, S. (2020). *JSON Canonicalization Scheme (JCS)*. RFC 8785. IETF.

Republic of Kenya. Copyright Act, No. 12 of 2001.

Republic of Kenya. Data Protection Act, No. 24 of 2019.

Republic of Kenya. Public Procurement and Asset Disposal Act, No. 33 of 2015.

Republic of Kenya. Public Private Partnerships Act, No. 14 of 2021.

Republic of Kenya. National Payment System Act, No. 39 of 2011.

Republic of Kenya. Consumer Protection Act, No. 46 of 2012.

**[ADD]** Sources for Kenyan developer and startup statistics, KUCCPS process description, and any competitor platforms named in section 2.5.

---

# APPENDICES

**Appendix A: Requirement–acceptance traceability** (extract). Source: `docs/platform/REQUIREMENTS.md` and `docs/spec/appendix-a-traceability.md`.

**Appendix B: Engagement state machine table.** Source: `docs/spec/06-feature-modules.md`, section 6.9 (stages 0–13, side branches, deadlines).

**Appendix C: Threat model summary.** Source: `docs/platform/THREAT_MODEL.md`.

**Appendix D: User study instruments.** [ADD: SUS questionnaire, acceptance questionnaire, interview guide, consent form.]

**Appendix E: Screenshots and walkthrough.** Source: `docs/demo/screenshots/`.

**Appendix F: How to run the demo.** See the "Run the demo" section of the project README and the public demo link once hosting is decided (decision D-71).

**Appendix G: Sample authorship certificate and verification page.**
