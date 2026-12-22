# WinterCare – Winter Emergency Assistance Platform
**"No One Should Face Winter Alone."**

WinterCare connects people who need winter help (shelter, food, blankets, warm clothing, medical help) with shelters/NGOs and volunteers, and tracks every request to completion.

> **Not an emergency service.** WinterCare is a community coordination platform. In immediate danger call your local emergency number (112 in India).

## Honest status

| Area | Status |
|---|---|
| Full workflow (request → accept → assign/claim → in progress → completed) | **Built and tested** (44 automated API checks pass, `npm test`) |
| Role-based auth (person / org / volunteer / admin), server-enforced | **Built and tested** |
| Local demo mode (JSON-file store, no AWS needed) | **Works.** Clearly labelled in the UI |
| DynamoDB repository, Lambda handler, SNS publisher, SAM template, Amplify config | **Code written, NOT verified against a real AWS account** (no credentials were available) |
| React UI (all 22 pages) | **Builds and serves; API verified.** Not yet reviewed visually in a real browser or on real phones: do a manual pass before judging |
| Interactive map | Not built (P2). Searchable location list is used instead |

Nothing in the app claims AWS is connected unless `DB_MODE=dynamodb` / `SNS_TOPIC_ARN` are set. `GET /api/health` and the in-app banner report the real mode.

## Quick start (local demo mode, no AWS)
```bash
npm run install:all
npm run seed          # demo data (see DEMO_ACCOUNTS.local-only.md)
npm run dev:api       # terminal 1 -> http://localhost:5000
npm run dev:web       # terminal 2 -> http://localhost:5173
npm test              # backend end-to-end tests
```
Copy `backend/.env.example` to `backend/.env` and set `JWT_SECRET` (any long random string).

## Architecture
```mermaid
flowchart LR
  U[Browser<br/>React + Vite] -->|HTTPS| AMP[AWS Amplify Hosting]
  U -->|REST /api| APIGW[API Gateway HTTP API]
  APIGW --> L[AWS Lambda<br/>Express via serverless-http]
  L -->|AWS SDK v3| DDB[(Amazon DynamoDB<br/>8 tables + GSIs)]
  L -->|Publish| SNS[Amazon SNS topic]
  SNS --> EM[Email / SMS subscribers<br/>only if verified]
```
Local mode swaps DynamoDB for a JSON file through the same repository interface (`backend/src/repositories`).

Backend layers: `routes → services → repositories` (+ `middleware`, `validators` using zod). Frontend: `pages / components / layouts / context / services`.

## Request workflow and rules
`Pending → Accepted → Assigned → In Progress → Completed`; side exits: `Cancelled` (requester, only while Pending) and `Rejected` (organization, reason required).

* Every transition is a **conditional update on the current status** (DynamoDB `ConditionExpression`; same semantics in local mode). Two organizations accepting, or two volunteers claiming, at once: exactly one wins, the other gets HTTP 409. Covered by tests.
* Privacy: exact location and phone are visible only to the requester, the accepting organization, the assigned volunteer and admins. Public lists never include phone numbers. Notification text never contains names, phones or addresses.
* Volunteers: must be in the request's city, max 3 active assignments; cannot read or update another volunteer's assignment.
* Duplicate submissions blocked (same category + description within 10 min), max 5 active requests per user.
* Audit log entries for registrations, request transitions, shelter changes and admin moderation.
* Rate limits on auth and request creation; helmet; CORS allow-list; bcrypt (bcryptjs) hashing; JWT; suspended accounts lose access immediately because each request re-loads the user.

## DynamoDB design
All tables: partition key `id`. GSIs use `createdAt` as sort key (newest first). Source of truth: `backend/src/repositories/schema.js`.

| Table | GSIs | Access patterns |
|---|---|---|
| users | email, role | login by email; list orgs/volunteers for notifications |
| organizations | ownerId | org profile |
| shelters | orgId, city | org's shelters; shelters by city |
| resources | shelterId | resources of a shelter |
| requests | userId, status, volunteerId, orgId | my requests; pending queue; opportunities (status=Accepted); volunteer's assignments; org's requests |
| assignments | volunteerId, requestId | assignment history |
| notifications | userId | inbox |
| auditLogs | entityId | audit trail |

Normal user flows use get-by-id or GSI queries. **Scans are used only** by admin screens and the public shelter/resource/stat listings (acceptable at hackathon scale; for production add city-keyed GSIs or a search index).

## API (all under `/api`, JSON; Bearer JWT unless public)
| Method & path | Role | Purpose |
|---|---|---|
| GET `/health` | public | Reports real DB/notification mode |
| GET `/public/shelters`, `/public/resources`, `/public/stats` · POST `/public/contact` | public | Browse; contact form |
| POST `/auth/register`, `/auth/login` · GET/PATCH `/auth/me` | public / any | Account |
| GET `/notifications` · POST `/notifications/read-all` | any | Inbox |
| POST `/requests` · GET `/requests/mine` · POST `/requests/:id/cancel` | person | Submit, list, cancel (Pending only) |
| GET `/requests/:id` | owner / org / volunteer / admin (visibility-checked) | Detail + timeline |
| POST `/requests/:id/progress` `{status: "In Progress"\|"Completed"}` | accepting org or assigned volunteer | Progress |
| GET/PUT `/org/profile` · CRUD `/org/shelters`, `/org/shelters/:id/resources`, `/org/resources/:id` | org | Shelter & inventory (ownership-checked) |
| GET `/org/requests`, `/org/volunteers` · POST `/org/requests/:id/accept\|reject\|assign` | org | Request management |
| GET `/volunteer/opportunities` · POST `/volunteer/requests/:id/claim` · GET `/volunteer/assignments` | volunteer | Deliveries |
| GET `/admin/overview\|users\|organizations\|requests\|audit\|suspicious` · PATCH `/admin/users/:id`, `/admin/organizations/:id` | admin | Oversight & moderation |

Errors: `{ "error": "message", "details": [{ "field", "message" }] }` with 400/401/403/404/409/429.

## AWS deployment (needs your AWS account)
1. **Backend (Lambda + HTTP API + DynamoDB + SNS)** with AWS SAM:
   ```bash
   cd backend
   npm ci --omit=dev
   sam build   # or: sam validate first
   sam deploy --guided --parameter-overrides JwtSecret=<32+ random chars> CorsOrigins=https://<your-amplify-domain>
   ```
   `backend/template.yaml` is generated from the schema (`node scripts/gen-sam.js`) and creates the 8 tables, the SNS topic, the Lambda and the HTTP API. **It has not been deployed by me**: run `sam validate` and review IAM before use. Note the `ApiUrl` output.
2. **Seed (optional, demo only)**: `DB_MODE=dynamodb AWS_REGION=<region> npm run seed` with your AWS credentials configured locally. Seeding only works in `dynamodb` mode if tables already exist.
3. **SNS**: the topic is created by the template. Notifications publish to it and are also stored in-app. Subscribe **verified** email addresses (confirm the subscription email). SMS requires leaving the SMS sandbox and verifying numbers. Without `SNS_TOPIC_ARN` the app reports channel `local`.
4. **Frontend (Amplify Hosting)**: connect the repo, set app root `frontend` (`amplify.yml` included), add env var `VITE_API_URL=<ApiUrl>`, and add a rewrite rule `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>` → `/index.html` (200) for client-side routing.
   For Vercel, set the project root to `frontend`; `frontend/vercel.json` provides the client-side route fallback. Set `VITE_API_URL` to a deployed backend URL ending in `/api`—deploying the frontend alone does not provide the API.
5. Never commit `.env` or credentials. Lambda uses its IAM role; locally use `aws configure`.

## Known limitations
* AWS pieces unverified (see status table). Local mode is the demonstrated path.
* Notifications are polled every 20 s in the UI (no websockets); request lists auto-refresh on the org screen.
* Shelter/resource availability is self-reported; "Verified" means only that an admin set the flag.
* No map, no email verification, no password reset, no image uploads. JWT lives in localStorage (acceptable for a demo; use httpOnly cookies for production).
* Public listings use DynamoDB scans; add GSIs/pagination for scale. Local JSON store is single-process only.
* Demo statistics on the landing page are live counts and include seeded records while demo data exists (labelled).
* Not yet reviewed with a real browser/assistive tech; accessibility work (labels, focus, contrast, reduced motion) was built in but not audited.

## Demo script (5 minutes)
1. Landing page: hero, live counts (note "includes sample demo data" label), disclaimer.
2. Log in as **person@** (click the demo chip) → *Request help*: blankets, Shimla, submit. Show the Pending timeline.
3. Log in as **ngo@** → *Manage requests*: new request appears **without exact address**. Accept it; the address unlocks.
4. Same screen: *Assign volunteer* (or let the volunteer claim it).
5. Log in as **volunteer@** → *Opportunities* → Accept assignment → pickup + delivery details → Start delivery → Mark completed.
6. Back as **person@**: bell shows notifications; request detail shows the full timeline.
7. Log in as **admin@**: overview charts, suspicious-activity tab, audit log; verify/suspend an organization.
8. Show `GET /api/health`, then the AWS slide: Amplify → API Gateway → Lambda → DynamoDB/SNS (state clearly which parts are live vs. local).

## Project write-up (short)
**Problem.** In cold spells, people don't know which shelter has beds or who can bring a blanket; organizations and volunteers can't see who needs what, so help is slow and duplicated.
**Solution.** One platform where requests, inventory and deliveries meet, with privacy-preserving visibility rules and a status workflow nobody can bypass.
**Who benefits.** People in need (faster, trackable help), NGOs/shelters (a single queue and inventory view), volunteers (clear, nearby tasks), admins (oversight and audit).
**AWS.** Amplify hosts the React app; API Gateway + Lambda run the Express API; DynamoDB stores data with conditional writes for race-free transitions; SNS carries PII-free notifications.
**Future scale.** City-keyed GSIs/OpenSearch for search, geospatial matching and maps, SQS/EventBridge for notification fan-out, Cognito for auth, multilingual UI and SMS for low-connectivity users.
