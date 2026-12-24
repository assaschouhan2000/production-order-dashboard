# Production Order Dashboard

A dashboard where manufacturing managers can see, create and update production orders. It is my submission for the SuDu AI Full Stack Developer pre-task.

**Stack:** Vue 3, Pinia, Node.js, Express 5, SQLite

- List of orders with ID, product, quantity, status and due date, plus search, status filter, sorting and pages
- Form to create an order, with a message next to each field that needs fixing
- Buttons to move an order from Pending to In Progress to Completed
- Optional extras: JWT sign-in and a mock AI priority score

## Run it locally

You need Node.js 22.13 or newer. Nothing else has to be installed.

```bash
npm ci          # installs the backend and the frontend
npm run seed    # adds 12 sample orders (optional)
npm run dev     # starts the API on :3000 and the dashboard on :5173
```

Open http://localhost:5173 and sign in with `manager` / `demo1234`. These are development defaults only: with `NODE_ENV=production`, the server won't start until you set your own secrets.

| Command | What it does |
|---|---|
| `npm test` | Runs the backend and frontend tests |
| `npm run build`, then `npm start` | Serves the API and the built dashboard together on http://localhost:3000 |

To change settings, copy `backend/.env.example` to `backend/.env`.

## How this helps SuDu AI automate 80% of routine work

Every day, a production manager decides which order to run next, checks what is late, and tells everyone where each job stands. This is often done with spreadsheets, calls and memory. This dashboard keeps all of it in one place. It ranks orders by how soon they are due and how large they are, marks late ones, and catches mistakes such as a missing quantity or a date in the past before they reach the factory floor. The manager still makes the decisions, but no longer has to collect and sort the information first. Because every order and status change follows the same rules, later steps such as reordering materials or warning a customer about a delay can be automated on top of it. That is how a simple order list becomes a building block towards automating 80% of routine operations.

## Architecture

```
Browser                          Node.js server                              Database
┌────────────────────┐   JSON   ┌──────────────────────────────────────┐    ┌────────┐
│ Vue components     │  + JWT   │ routes + validation   HTTP in and out│    │        │
│   ↓                │ ───────► │   ↓                                  │    │ SQLite │
│ Pinia stores       │          │ service               business rules │    │        │
│   ↓                │ ◄─────── │   ↓                                  │    │        │
│ API client         │          │ repository            all the SQL    │───►│        │
└────────────────────┘          └──────────────────────────────────────┘    └────────┘
```

```
backend/src/
  orders/     routes, validation, service, repository, status rules, priority score
  auth/       sign-in and token check
  db/         schema.sql, connection, seed data
  shared/     errors, error handler, date helpers
frontend/src/
  components/ sign-in, order form, order table, dashboard
  stores/     auth and orders (Pinia)
  api/        the only file that calls fetch
```

Each layer only knows the one below it. The service has no HTTP or SQL in it, so its rules can be tested alone and moved elsewhere.

### API

All `/api/orders` endpoints need the header `Authorization: Bearer <token>`.

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/login` | Returns a token for `{ username, password }` |
| `GET /api/orders` | Lists orders. Query: `page`, `pageSize` (max 100), `status`, `search`, `sort` (`priority`, `dueDate`, `quantity`, `id`), `direction` |
| `POST /api/orders` | Creates an order from `{ productName, quantity, dueDate }` |
| `PATCH /api/orders/:id` | Changes the status with `{ status }` |
| `GET /api/health` | Health check for a host or load balancer |

Errors always have the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": { "quantity": "Quantity must be a whole number of 1 or more." } } }
```

Status codes: `400` invalid input, `401` not signed in, `404` no such order, `409` status change not allowed, `429` too many failed sign-ins.

## Technical choices

| Choice | Why |
|---|---|
| **SQLite, built into Node.js** (`node:sqlite`) | There is no database or native package to install, so reviewers can run the app at once. It is still real SQL with constraints and indexes, which keeps a move to PostgreSQL small. Node may print an "experimental" warning for it, which is safe to ignore here. |
| **Express 5** | Small and well known. Version 5 passes errors from handlers to one central error handler. |
| **Validation without a library** | Three fields don't justify a dependency. With more forms, I would move to a schema library such as Zod. |
| **Vue 3 with Pinia** | The preferred version, and its official state library. |
| **No Vue Router or UI kit** | There is one screen. Plain CSS keeps the bundle at about 35 kB compressed. |
| **`helmet`, `express-rate-limit`, `jsonwebtoken`** | Security code is better taken from maintained libraries than written by hand. |
| **Jest, Supertest, Vitest, Vue Test Utils** | The usual tools for each side. Vitest reuses the Vite setup. |

### Priority score

The score runs from 0 to 100: 70% from how close the due date is (within 30 days) and 30% from quantity (up to 1,000 units). 70 or more is High, 40 or more is Medium. It is a clear rule rather than a trained model, so a manager can see why an order is at the top. The formula is in one file, `priority.js`, and could be replaced by a real model later.

## Testing strategy

I put most tests where a mistake would cost the most: the rules and the API.

- **Unit tests** cover the priority score and the status rules, with no database or server.
- **API tests** send real HTTP requests to the app with a fresh in-memory SQLite database each time. They cover validation, sign-in, paging, filters, status changes and error codes.
- **Frontend tests** cover the order table, the message after a status change, a slow old search arriving after a newer one, and signing out when a session ends.

"Today" is passed into the code, so the tests don't depend on the day they run. Next, I would add browser tests (Playwright) for the main path: sign in, create an order, complete it.

## Scalability

**In place now**

- The database does the filtering, sorting and paging, and a page is never more than 100 orders.
- Indexes cover due date, and status with due date. With 100,000 orders in memory on a development machine, fetching a page took about 0.3 ms sorted by due date and 33 ms sorted by priority.
- The API keeps no session in memory, so several copies can run behind a load balancer once the database is shared.
- A status only changes if it is still what the user's request started from, so two managers can't silently overwrite each other.

**What I would do next, in this order**

1. **Move to PostgreSQL** when more than one server is needed. Only the repository changes, though its calls become asynchronous.
2. **Store the priority score** in an indexed column and refresh it each night and on every change. It is calculated for every row today, which is why that sort is the slower one.
3. **Page by cursor instead of page number**, because high page numbers get slower as the table grows.
4. **Run several API copies behind a load balancer**, and move the sign-in limit from memory to Redis so they share it.
5. **Cache in Redis** only if measurements show repeated reads are the problem.

### Moving to microservices

I would keep this as one application until teams or load need a split, because separate services add network failures and harder debugging. The `orders` folder is already the natural place to cut:

1. Order management becomes its own service with its own database. An API gateway checks tokens and routes requests.
2. It publishes events such as `OrderCreated` and `OrderStatusChanged` to a broker (RabbitMQ or Kafka). Inventory, scheduling and notifications listen, instead of being called directly.
3. Events are saved in an outbox table in the same transaction as the order, so none are lost if the broker is down. Consumers ignore repeats by event ID.
4. The priority score becomes a consumer of these events, so a real model can be trained and released separately.
5. Shared request IDs, logs and traces let one order be followed across services.

## Assumptions

- There is one role, the manager, with one account set in the configuration. Real use needs a users table, hashed passwords and roles.
- Orders go Pending → In Progress → Completed. In Progress can go back to Pending. Completed is final.
- Quantity is a whole number from 1 to 1,000,000.
- A new order can be due today or later. "Today" follows the plant's time zone, which is `Asia/Kuala_Lumpur` by default.
- The brief asks for status updates only, so other fields can't be edited after an order is created.
- The token is kept in `sessionStorage`, which is simple and ends with the tab. For production I would use an `HttpOnly` cookie with CSRF protection.

## AI Usage Log

I used **Claude** (Anthropic), in the Claude app.

### 1. First version of the project

**Exact prompt**

> yes start the SUDU project

Claude already had the pre-task brief from earlier in the conversation and re-read it before starting. It had suggested beginning with the orders API, database and tests, and this prompt was my reply.

**Relevant output**

Claude wrote the first version of everything in this repository: the backend, database schema, sample data, frontend, tests and this README. The code is the output, so it is not repeated here. The main design decisions it proposed were:

- routes, service and repository layers, with SQLite behind the repository
- a rule-based priority score that SQL can also sort by
- `409 Conflict` for status changes that aren't allowed or that clash with another user
- one server for both the API and the built dashboard

It also ran the tests, used the app in a browser at desktop and phone sizes, and fixed two layout problems it found there: a misaligned quantity on phones and a stretched button beside error messages. Its first choice of SQLite package, `better-sqlite3`, was blocked on my Windows PC by Smart App Control, so it switched to the SQLite built into Node.js.

**How I used or changed it**

I kept this version as the base. I ran the app, signed in and checked the order list. Then I changed the priority rule, as described below.

### 2. Priority weights

**Exact prompt**

> what i need to do now

**Relevant output**

Claude asked me to decide how much a close due date should matter compared with a large order, by editing two constants in `priority.js`. It gave `0.7` and `0.3` as an example:

```js
const URGENCY_WEIGHT = 0.6;
const QUANTITY_WEIGHT = 0.4;
```

**How I used or changed it**

I changed the weights from 60/40 to 70/30, because a late order costs the factory more. Claude then ran the tests again, which all passed, and updated the "Priority score" section of this README to match.

### 3. Completed orders seemed to disappear

**Exact prompts**

> now that has been removed form the lit

> yes

**Relevant output**

Claude checked the database and found that my orders were saved. They had moved to page 2, because a completed order has no priority and the list shows the highest priority first. It suggested this clearer message, and I replied "yes":

> PO-00014 is now Completed. Completed orders are at the end of the list.

**How I used or changed it**

I found this while testing the app myself: I created two orders, started them and completed them, and then couldn't see them in the list. I accepted the new message. Claude added it to `OrderDashboard.vue` with two tests.
