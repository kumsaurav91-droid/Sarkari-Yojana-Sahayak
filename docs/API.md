# API reference

JSON over HTTP. All `POST`, `PUT` and `DELETE` requests need the header `x-csrf-token` (value from `GET /api/bootstrap`, refreshed on login/register). Cookies: `sys.sid` (HttpOnly, SameSite=Lax). Errors: `{ "error": "message" }` with 400 invalid input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict, 429 rate limited, 500 generic.

## Public
| Method | Route | Body / query | Response |
|---|---|---|---|
| GET | `/api/bootstrap` | | `{ csrf, user, schemes[], elig{ schemeId: overall } }` (elig only when logged in) |
| GET | `/api/schemes` | `?q=&category=` | `{ schemes[] }` published only |
| GET | `/api/schemes/:id` | | `{ scheme }` |
| POST | `/api/auth/register` | `{ name, email, password }` | 201 `{ user, csrf }` |
| POST | `/api/auth/login` | `{ email, password }` | `{ user, csrf }` |
| POST | `/api/auth/logout` | | `{ ok }` |
| POST | `/api/eligibility/check/:id` | `{ answers, saveToProfile }` | `{ overall, items[], missing[], source, alternatives[], disclaimer }`. Works for visitors (not saved) and users (saved to history) |
| POST | `/api/chat` | `{ message }` | `{ text, source: 'ai'\|'template', language, followUp, schemes[{id,name,label}], disclaimer }` |
| POST | `/api/contact` | `{ name, email, topic, scheme?, text }` | 201 `{ ok }` |

## Logged-in user (own data only)
| Method | Route | Body | Response |
|---|---|---|---|
| PUT | `/api/profile` | `{ name, profile{ dateOfBirth, state, educationLevel, occupation, annualFamilyIncome, gender } }` | `{ user }` |
| POST | `/api/schemes/:id/save` / `unsave` | | `{ saved[] }` |
| POST | `/api/recommendations` | `{ category? }` | `{ main[], other[] }` (never includes "Criteria not met") |
| GET | `/api/history/eligibility` | | `{ checks[] }` |
| GET | `/api/history/recommendations` | | `{ runs[] }` |
| DELETE | `/api/account` | `{ password }` | `{ ok }` removes user, checks and history |

## Admin (server checks role on every route)
`GET /api/admin/summary`, `GET /api/admin/schemes`, `GET /api/admin/schemes/:id`, `POST /api/admin/schemes`, `PUT /api/admin/schemes/:id` (writes a verification log), `POST /api/admin/schemes/:id/publish` `{ publish }`, `GET /api/admin/review-queue`, `GET /api/admin/users`, `POST /api/admin/users/:id/toggle`, `GET /api/admin/messages`, `GET /api/admin/logs`.

Admins are created only with `npm run create-admin`. Roles cannot be changed through the API. Schemes are never hard-deleted; unpublish instead.

## Scheme JSON (browser shape)
`id, slug, name, cat, summary, amount, deadline, target[], st, benefits[], docs[], steps[], faq[[q,a]], url, kw, status, verified, interval, nextReview, pub, complete, rules[{k,op,mand,desc,val,list,min,max}]`

Eligibility result item: `{ criterionKey, description, mandatory, status: MATCHED|NOT_MET|UNKNOWN, userValue }`. Overall: `MATCHED | NOT_MET | MORE_INFO | UNABLE`.
