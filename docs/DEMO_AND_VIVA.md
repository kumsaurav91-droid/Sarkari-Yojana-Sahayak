# Demo script and viva notes

## Architecture (for the report)
```mermaid
flowchart TD
  U[User browser] --> P[public: HTML, CSS, JS]
  P -->|JSON + CSRF token| A[Express API]
  A --> M[(MongoDB)]
  A --> E[Eligibility engine: decides]
  E --> R[Ranker: orders]
  A --> C[Chatbot: finds records]
  C -->|only if configured| AI[AI adapter: phrases]
  C --> E
```
```mermaid
erDiagram
  USER ||--o{ ELIGIBILITY_CHECK : runs
  USER ||--o{ RECOMMENDATION_HISTORY : receives
  USER }o--o{ SCHEME : saves
  SCHEME ||--o{ ELIGIBILITY_CHECK : assessed_in
  SCHEME ||--o{ VERIFICATION_LOG : logged_in
  USER ||--o{ VERIFICATION_LOG : performed_by
```

## Demo (about 8 minutes)
1. **Search:** Schemes > filter "Women and health" > open a scheme: benefits, documents, steps, official link, status badge.
2. **Honest data:** point at "Under review" and say why (data policy page).
3. **Eligibility, missing is not failure:** log in, open a scheme, skip the income question. Result: "More information required".
4. **Eligibility, not met with reasons:** answer an age outside the range. Result: "Criteria not met" with the criterion, plus alternatives.
5. **Recommendations:** ranked list with labels; no "Criteria not met" scheme appears.
6. **Chatbot:** "Mujhe scholarship wali sarkari yojana chahiye" (Hinglish). Then an off-topic question: it says it has no verified information.
7. **AI off:** stop the AI key (or leave it empty): chatbot still answers, everything else unaffected.
8. **Admin:** log in as admin, open the review queue, verify a scheme and show the new log entry. A normal user opening admin sees "Not allowed".

## Likely viva questions
| Question | Short answer |
|---|---|
| Why rules for eligibility? | Predictable, explainable, testable. A wrong AI answer about eligibility is not acceptable. |
| What does the AI do? | Understands Hindi/English/Hinglish and phrases answers from our records. It never decides and never supplies links. |
| How do you reduce hallucination? | Retrieval from our database, closed-book prompt, precomputed eligibility, link whitelist, overclaim check, template fallback. Reduced, not eliminated. |
| Is the ranking machine learning? | No. Score = relevance (0-40) + eligibility (0-40) + completeness (0-20). Internal only, not a percentage. |
| What if the AI is down? | Timeout, retry once, then template answer. Search, eligibility and recommendations never depend on it. |
| How do you protect data? | Hashed passwords, server sessions, CSRF, injection defence, rate limits, minimal profile, no identity documents, delete-account. |
| Why MongoDB? | Rules, documents and steps differ per scheme and nest naturally in one document. Trade-off: no foreign keys, handled by schemas and existence checks. |
| Limitations? | 25 Central schemes, records need human verification, results are initial assessments, AI quality varies. |
