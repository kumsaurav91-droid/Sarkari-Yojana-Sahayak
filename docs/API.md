# API reference (v2.0)

JSON over HTTP. All `POST`, `PUT` and `DELETE` requests require the header `x-csrf-token` (returned by `GET /api/bootstrap` and refreshed on login/register). Cookies: `sys.sid` (`HttpOnly`, `SameSite=Lax`). Errors return `{ "error": "message" }` with status `400` invalid input, `401` not logged in, `403` not allowed, `404` not found, `409` conflict, `429` rate limited, `503` optional provider unconfigured, or `500` generic error.

## Public routes
| Method | Route | Body / query | Response |
|---|---|---|---|
| GET | `/api/health` | | `{ status: 'ok'\|'degraded', version, db: 'connected'\|'disconnected', uptimeSec }` (no session/CSRF/rate-limit overhead) |
| GET | `/api/bootstrap` | | `{ csrf, user, firebase, siteImages{ categories, banners }, schemes[], elig{ schemeId: overall } }` (`elig` only when logged in; `firebase` is `null` if unconfigured) |
| GET | `/api/schemes` | `?q=&category=` | `{ schemes[] }` published only |
| GET | `/api/schemes/:id` | | `{ scheme }` |
| POST | `/api/auth/register` | `{ name, email, password }` | `201 { user, csrf }` |
| POST | `/api/auth/login` | `{ email, password, adminOnly? }` | `{ user, csrf }` |
| POST | `/api/auth/firebase` | `{ idToken, adminOnly? }` | `{ user, csrf, isNew }` (verifies RS256 Firebase ID token; `503` when Firebase keys are unset) |
| POST | `/api/auth/logout` | | `{ ok }` |
| POST | `/api/eligibility/check/:id` | `{ answers, saveToProfile }` | `{ overall, items[], missing[], source, alternatives[], disclaimer }`. Visitors can run checks without saving; logged-in users get checks saved to history |
| POST | `/api/chat` | `{ message }` | `{ text, source: 'ai'\|'template', language, followUp, schemes[{id,name,label}], disclaimer }` |
| POST | `/api/contact` | `{ name, email, topic, scheme?, text }` | `201 { ok }` |

HTML auth action routes served by Express: `GET /auth/action`, `GET /auth/reset`, `GET /reset-password` (serve `public/auth/action.html`).

## Logged-in user routes (own data only)
| Method | Route | Body | Response |
|---|---|---|---|
| PUT | `/api/profile` | `{ name?, lang?, profile{ dateOfBirth, state, educationLevel, occupation, annualFamilyIncome, gender, areaType, rationCard, socialCategory, disabilityStatus } }` | `{ user }` |
| POST | `/api/schemes/:id/save` / `unsave` | | `{ saved[] }` |
| POST | `/api/recommendations` | `{ category? }` | `{ main[], other[] }` (never includes "Criteria not met"; score is internal only) |
| GET | `/api/history/eligibility` | | `{ checks[] }` |
| GET | `/api/history/recommendations` | | `{ runs[] }` |
| DELETE | `/api/account` | `{ password }` (or `{ confirm: "DELETE" }` for passwordless Google accounts) | `{ ok }` removes user, eligibility checks and recommendation history |

## Admin routes (server checks `role === 'admin'` on every route)
- `GET /api/admin/summary` — total, verified, underReview, needsVerification, overdue, users, messages, unreadMessages
- `GET /api/admin/schemes` · `GET /api/admin/schemes/:id`
- `POST /api/admin/schemes` · `PUT /api/admin/schemes/:id` (writes an append-only verification log entry)
- `POST /api/admin/schemes/:id/publish` `{ publish }` (schemes are never hard-deleted; unpublish instead)
- `POST /api/admin/schemes/:id/featured` `{ featured }` (toggles Home Slider visibility)
- `GET /api/admin/review-queue`
- `GET /api/admin/users` · `POST /api/admin/users/:id/toggle` · `DELETE /api/admin/users/:id` (removes user and history; blocks self-disable and self-delete)
- `GET /api/admin/messages` · `POST /api/admin/messages/:id/read` `{ read }` · `DELETE /api/admin/messages/:id`
- `GET /api/admin/media` · `PUT /api/admin/media` `{ categories{}, banners{} }` · `PUT /api/admin/media/scheme/:id` `{ bannerUrl?, summary?, featured? }` (manage Home Hero Slider & site-wide images without code edits)
- `GET /api/admin/logs`

Admins are created only with `npm run create-admin`. Roles can never be changed through the API.

## Browser JSON shapes (DTOs)
- **User:** `id, name, email, role, lang, avatarUrl, authProvider, hasPassword, profile, saved[]` (never exposes `passwordHash` or `firebaseUid`)
- **Scheme:** `id, slug, name, cat, summary, amount, deadline, target[], st, benefits[], docs[], steps[], faq[[q,a]], url, kw, helpline, ministry, launched, overview, whoFor[], keyPoints[], refs[{label,url}], status, verified, interval, nextReview, pub, featured, complete, rules[{k,op,mand,desc,val,list,min,max}], notes`
- **Eligibility item:** `{ criterionKey, description, mandatory, status: MATCHED|NOT_MET|UNKNOWN, userValue }`
- **Overall eligibility:** `MATCHED | NOT_MET | MORE_INFO | UNABLE`
