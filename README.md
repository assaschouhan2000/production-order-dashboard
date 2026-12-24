# Production Order Dashboard

A dashboard where manufacturing managers can see, create and update production orders. It is my submission for the SuDu AI Full Stack Developer pre-task.

**Stack:** Vue 3, Pinia, Node.js, Express 5, SQLite

- List of orders with ID, product, quantity, status and due date, plus search, filters, sorting and pages
- Form to create an order, with a message next to each field that needs fixing
- Buttons to start, complete and resume an order
- On Hold and Cancelled statuses, and reopening an order that was completed by mistake
- Quantity corrections while production hasn't started
- A priority based on due date, delay, customer, blocked orders and quantity, which a manager can overrule
- An activity log for each order: who changed what, when and why
- An overdue view showing how many days late each order is
- JWT sign-in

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

Every day, a production manager decides which order to run next, checks what is late, and tells everyone where each job stands. This is often done with spreadsheets, calls and memory. This dashboard keeps all of it in one place. It ranks orders by due date, delay, customer importance and whether other work is waiting for them, shows what is late, and catches mistakes such as a missing quantity or a date in the past before they reach the factory floor. Every change is recorded with a reason, so nobody has to ask around to find out what happened. The manager still makes the decisions, and can overrule the ranking, but no longer has to collect and sort the information first. Because every order and status change follows the same rules, later steps such as reordering materials or warning a customer about a delay can be automated on top of it. That is how a simple order list becomes a building block towards automating 80% of routine operations.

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
  orders/     routes, validation, service, repository, status rules, priority
  auth/       sign-in and token check
  db/         schema.sql, connection, seed data
  shared/     errors, error handler, date helpers
frontend/src/
  components/ sign-in, order form, order table, order details, dashboard
  stores/     auth and orders (Pinia)
  api/        the only file that calls fetch
```

Each layer only knows the one below it. The service has no HTTP or SQL in it, so its rules can be tested alone and moved elsewhere.

### API

All `/api/orders` endpoints need the header `Authorization: Bearer <token>`.

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/login` | Returns a token for `{ username, password }` |
| `GET /api/orders` | Lists orders. Query: `page`, `pageSize` (max 100), `status`, `overdue=true`, `search`, `sort` (`priority`, `dueDate`, `quantity`, `id`), `direction` |
| `POST /api/orders` | Creates an order from `{ productName, quantity, dueDate }`. Optional: `customerName`, `customerImportance` (`Standard`, `Important`, `Key`), `blocksOtherOrders` |
| `PATCH /api/orders/:id` | Makes one change: `{ status }`, `{ quantity }` or `{ priorityOverride }`, with a `reason` where one is needed. Send the `version` you last read to be told about clashes |
| `GET /api/orders/:id/activity` | Everything that happened to an order, newest first |
| `GET /api/health` | Health check for a host or load balancer |

Errors always have the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": { "quantity": "Quantity must be a whole number of 1 or more." } } }
```

Status codes: `400` invalid input, `401` not signed in, `404` no such order, `409` change not allowed in this status, or someone else changed the order first, `429` too many failed sign-ins.

## Technical choices

| Choice | Why |
|---|---|
| **SQLite, built into Node.js** (`node:sqlite`) | There is no database or native package to install, so reviewers can run the app at once. It is still real SQL with constraints and indexes, which keeps a move to PostgreSQL small. Node may print an "experimental" warning for it, which is safe to ignore here. |
| **Express 5** | Small and well known. Version 5 passes errors from handlers to one central error handler. |
| **Validation without a library** | One small form doesn't justify a dependency. With more forms, I would move to a schema library such as Zod. |
| **Vue 3 with Pinia** | The preferred version, and its official state library. |
| **No Vue Router or UI kit** | There is one screen. Plain CSS keeps the bundle at about 38 kB compressed. |
| **`helmet`, `express-rate-limit`, `jsonwebtoken`** | Security code is better taken from maintained libraries than written by hand. |
| **Jest, Supertest, Vitest, Vue Test Utils** | The usual tools for each side. Vitest reuses the Vite setup. |

### Order statuses

| From | Can go to |
|---|---|
| Pending | In Progress, On Hold, Cancelled |
| In Progress | Completed, Pending, On Hold, Cancelled |
| On Hold | In Progress, Pending, Cancelled |
| Completed | In Progress (reopened) |
| Cancelled | Nothing. It is kept for reporting, not deleted |

Putting an order on hold, cancelling it and reopening it all need a reason. The quantity can be corrected, with a reason, only while an order is Pending or On Hold, because once production starts it affects materials and planning. An order in production has to be put on hold first.

### Priority

| Factor | Points |
|---|---|
| Due date: closer within the next 30 days | up to 30 |
| Customer importance: Standard, Important or Key | 0, 12.5 or 25 |
| Delay: days late, up to 14 | up to 20 |
| Blocks other orders | 15 |
| Quantity: up to 1,000 units | up to 10 |

55 or more is High, 30 or more is Medium. The deadline and the customer count the most. An order that is already late gets extra attention, but doesn't come first by itself. Blocking other orders matters because one delay can hold up the whole process. Quantity counts the least, so a large order doesn't beat a small critical one just by being large. A manager can set High, Medium or Low by hand, with a reason, and can go back to automatic later.

This is the "AI-driven" feature from the brief, done as a clear rule rather than a trained model, so a manager can see why an order is at the top. The points are a starting point. A real plant should tune them against its own past orders, and the activity log would show where managers disagreed with the score.

## Testing strategy

I put most tests where a mistake would cost the most: the rules and the API.

- **Unit tests** cover the priority rule and the change rules, with no database or server.
- **API tests** send real HTTP requests to the app with a fresh in-memory SQLite database each time. They cover validation, sign-in, paging, filters, every kind of change, the activity log and error codes.
- **Frontend tests** cover the order table, changing an order with a reason, the message after a status change, a slow old search arriving after a newer one, and signing out when a session ends.

"Today" is passed into the code, so the tests don't depend on the day they run. Next, I would add browser tests (Playwright) for the main path: sign in, create an order, complete it.

## Scalability

**In place now**

- The database does the filtering, sorting and paging, and a page is never more than 100 orders.
- Indexes cover due date, and status with due date. With 100,000 orders in memory on a development machine, fetching a page took about 0.4 ms sorted by due date and 52 ms sorted by priority.
- The API keeps no session in memory, so several copies can run behind a load balancer once the database is shared.
- Every order has a version number. If someone else changed the order after you opened it, your change is refused and you see the latest version, so managers can't silently overwrite each other.
- A change and its activity entry are saved in one transaction, so the log can't miss anything.

**What I would do next**

I would measure first and fix the bottleneck that shows up, rather than add infrastructure because the order count went up. For 100,000 orders and 50 users, I expect this order:

1. **Watch it:** log slow queries, response times and error rates.
2. **Move to a database server** (PostgreSQL or MySQL) when more than one app server is needed. Only the repository changes, though its calls become asynchronous. Then check the real queries with `EXPLAIN` and add indexes where they help.
3. **Store the priority score** in an indexed column and refresh it each night and on every change. It is calculated for every row today, which is why that sort is the slower one.
4. **Page by cursor instead of page number**, because high page numbers get slower as the table grows.
5. **Run several API copies behind a load balancer**, and move the sign-in limit from memory to Redis so they share it.
6. **Cache dashboard totals**, then add read replicas and archive old orders, only if the measurements call for it.

### Moving to microservices

I would keep this as one application until teams or load need a split, because separate services add network failures and harder debugging. The `orders` folder is already the natural place to cut:

1. Order management becomes its own service with its own database. An API gateway checks tokens and routes requests.
2. It publishes events such as `OrderCreated` and `OrderStatusChanged` to a broker (RabbitMQ or Kafka). Inventory, scheduling and notifications listen, instead of being called directly.
3. Events are saved in an outbox table in the same transaction as the order, so none are lost if the broker is down. Consumers ignore repeats by event ID.
4. The priority score becomes a consumer of these events, so a real model can be trained and released separately.
5. Shared request IDs, logs and traces let one order be followed across services.

## Assumptions

- There is one role, the manager, with one account set in the configuration. So "only authorised users may reopen an order" means any signed-in manager for now.
- Quantity is a whole number from 1 to 1,000,000.
- A new order can be due today or later. "Today" follows the plant's time zone, which is `Asia/Kuala_Lumpur` by default.
- Whoever creates the order knows the customer's importance and whether other orders wait for it. In a full ERP, both would come from customer and planning data.
- The token is kept in `sessionStorage`, which is simple and ends with the tab. For production I would use an `HttpOnly` cookie with CSRF protection.

## Known limits

- **A manual priority doesn't expire.** An order set to Low stays Low even when it becomes late. I would give it an end date, or warn the manager.
- **Customer importance is chosen on each order.** If everyone picks Key, it stops meaning anything. It should come from the customer's record.
- **"Blocks other orders" is a tick box**, so it can go out of date once the waiting order is finished. Linking the actual orders would fix that.
- **Reopening an order only changes its status.** In a full ERP, goods already added to stock would have to be reversed too.
- **The quantity already made isn't tracked**, so a correction could go below it. That needs a "quantity made" field.

## Planned but not built

I kept to a prototype that fits the time suggested in the brief. Next, I would add:

- user accounts with roles, so that only some people can reopen orders or approve a quantity change after production starts
- material availability and links to the exact orders that are waiting, both feeding the priority
- for late orders: a responsible person or department, a new expected date, the quantity still to make, and escalation
- notifications for serious delays only, so people don't learn to ignore them

## AI Usage Log

I used **Claude** (Anthropic) to write the code, tests and this README. I later changed `orderStatus.js` myself (entry 8). I used **ChatGPT** (OpenAI) for technical discussion, to review the approach, and to organise my design answers and improve their English. Entries 5 and 6 have the design decisions I gave to Claude. The sections below follow the order in which things happened, so the first ones describe parts that later changed.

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

I changed the weights from 60/40 to 70/30, because a late order costs the factory more. (Entries 5 and 6 later replaced this rule.) Claude then ran the tests again, which all passed, and updated the "Priority score" section of this README to match.

### 3. Completed orders seemed to disappear

**Exact prompts**

> now that has been removed form the lit

> yes

**Relevant output**

Claude checked the database and found that my orders were saved. They had moved to page 2, because a completed order has no priority and the list shows the highest priority first. It suggested this clearer message, and I replied "yes":

> PO-00014 is now Completed. Completed orders are at the end of the list.

**How I used or changed it**

I found this while testing the app myself: I created two orders, started them and completed them, and then couldn't see them in the list. I accepted the new message. Claude added it to `OrderDashboard.vue` with two tests.

### 4. Discussing the design with ChatGPT

I didn't copy this prompt from the chat. I wrote it from memory, so the wording may differ from what I sent, and I haven't included ChatGPT's replies.

**Prompt, from memory**

<details>
<summary>What I asked ChatGPT</summary>

> I am working on an order management system. I want to discuss some of my approaches and logic with you.
>
> First, regarding order priority, I don't think we should calculate it only based on due date and quantity. We should also consider customer importance, how many days the order is overdue, and whether that order is blocking another order or the next production stage. Sometimes a small order can be more important than a large order, depending on the customer and business impact. I also think managers should have the option to manually change priority when required.
>
> For order statuses, I want to add On Hold and Cancelled. We should not delete cancelled orders because we might need their history later. Also, if someone accidentally marks an order as completed, an authorized manager should be able to reopen it, but the reason and action must be recorded in the activity log.
>
> For overdue orders, I think managers should have a separate view where they can see the order number, customer, due date, how many days it is overdue, current status, remaining quantity and reason for delay. They should also be able to change priority, assign responsibility, update expected completion dates and add notes.
>
> For quantity editing, I think managers should be able to correct mistakes while an order is Pending or On Hold. Once production starts, changing the quantity should require additional authorization because it can affect production planning and inventory. Completed and cancelled orders should not be directly editable.
>
> I also want every important change to be recorded, including the old value, new value, who made the change, when it happened and the reason.
>
> One more thing: consider if we have around 100,000 orders and 50 users using the system. My first approach would be to check MySQL performance, indexes, query optimization and pagination. I would also consider concurrent updates, transactions, caching and monitoring. I don't think we should immediately introduce microservices or complicated infrastructure without first identifying actual performance problems.
>
> Can you review these approaches from a senior developer's perspective? Tell me if the logic makes sense, what problems or edge cases I might be missing, and what technical improvements you would recommend. I also want to understand the reasoning behind the recommendations so I can explain my decisions during the technical interview.

</details>

**How I used it**

I used ChatGPT to discuss these ideas, challenge my assumptions, identify edge cases and understand the technical trade-offs. The result is the set of answers in entry 5.

### 5. My design decisions

After using the first version, I decided how the system should really work. Claude asked me five questions: what makes an order urgent, whether a completed order can be reopened, what a manager needs for late orders, how to correct a wrong quantity, and what I would change first for 100,000 orders. I wrote my answers as the prompt below. The ideas and decisions are based on my own understanding as a developer. I used ChatGPT to help organise my thoughts and improve the English.

**Exact prompt**

<details>
<summary>My five answers, in full</summary>

> 1. I don't think priority should depend only on the due date or quantity. Other factors should include customer importance, production dependencies, material availability, and whether a delay could affect other orders .A late order should get attention, but it shouldn't automatically be the highest priority in every situation. For example, a small order for an important customer or an order blocking the next production stage could be more urgent than a large order with a flexible deadline. I would use a combination of due date, delay duration, customer importance, and business impact to determine priority. The system should also allow managers to manually adjust priority when necessary.
> 2. Yes, I believe a completed order should be reopenable if someone marked it complete by mistake. However, this action should be restricted to authorized users and recorded in an activity log, including who reopened it and why.
>
> I would also introduce two additional statuses: Cancelled and On Hold.
>
> * Cancelled: When an order is no longer required. It should not be deleted because we may need its history for reporting.
> * On Hold: When production is temporarily stopped due to missing materials, customer confirmation, payment issues, or other reasons.
>
> A completed order should remain completed unless an authorized user explicitly reopens it.
>
> 3. 3. Late Orders – What should managers see and do?
>
> Managers should have a dedicated overdue-orders view or dashboard.
> For every overdue order, they should be able to see:
>
> * Order number and customer details.
> * Original due date and how many days it is overdue.
> * Current production status.
> * Order quantity and remaining quantity.
> * Assigned department or responsible person.
> * Reason for the delay, if available.
>
> Managers should be able to change priorities, assign responsibility, update expected completion dates, add delay notes, and escalate critical orders.
> I would also use visual indicators to highlight overdue orders, with more serious delays receiving greater attention. Notifications should be useful without creating unnecessary alerts.
> 4. Mistakes – Can managers edit the wrong quantity?
> Yes. Managers should be able to correct an incorrect quantity, but editing permissions should depend on the order's current status.
> I would allow quantity changes while an order is in Pending or On Hold status. Once production has started, changes should require additional authorization because they may affect material planning, production scheduling, and inventory.
> For completed or cancelled orders, I would prevent direct editing. If a correction is genuinely necessary, an authorized user should follow a controlled correction or reopening process.
> Every change should be recorded in an audit log with the old value, new value, user, timestamp, and reason. This provides accountability and makes it easier to investigate mistakes.
> 5. Growth – What would I change for 100,000 orders and 50 users?
> My first priority would be database performance and scalability, especially around MySQL queries and indexing.
> Based on practical experience with large MySQL tables, I would focus on the following:
>
> * Database indexing: Add appropriate indexes to frequently searched and filtered columns, such as order ID, status, due date, and customer ID. I would use composite indexes where query patterns justify them.
> * Query optimization: Review slow queries using EXPLAIN and slow query logs. Avoid SELECT * and unnecessary joins, and retrieve only the data needed.
> * Pagination: Use server-side pagination rather than loading thousands of records at once. For large datasets, I would consider cursor-based pagination instead of relying heavily on large OFFSET values.
> * Database structure: Review relationships, constraints, and data types to ensure the schema remains efficient and consistent.
> * Concurrency: Handle simultaneous updates safely using transactions and appropriate locking or optimistic concurrency checks to prevent users from overwriting each other's changes.
> * Caching: Cache frequently requested dashboard summaries and other data that does not need to be refreshed on every request.
> * Monitoring: Track query performance, database load, response times, and error rates to identify bottlenecks before they become serious problems.
>
> I would not immediately introduce complex infrastructure or microservices just because the order count has increased. First, I would measure the actual bottlenecks and optimize the existing architecture. If the workload eventually requires it, I would consider read replicas, background jobs, and archiving older records.
> My overall approach: I would prioritize data accuracy, clear order tracking, controlled permissions, and database performance. A good production management system should not only work correctly today but also remain reliable as the number of orders, users, and daily operations increases.

</details>

Claude then asked which parts to build now, and I chose all four it listed: the new priority rule; On Hold, Cancelled and reopening; quantity corrections; and the activity log with the overdue view.

**Relevant output**

Claude changed the database, API, dashboard, tests and README to follow these decisions. It filled in the details I hadn't specified:

- the points for each priority factor and the limits for High and Medium
- "blocks other orders" as a simple yes or no
- a version number on each order to detect clashes
- one change per request, so that each activity entry has its own reason

It left out roles, material availability, responsible people, expected dates and notifications, which are listed under "Planned but not built".

**How I used or changed it**

These decisions replaced the rules in Claude's first version: the priority no longer depends only on due date and quantity, and a completed order is no longer final.

### 6. My priority points

Claude had proposed these points: due date 35, customer 25, delay 15, blocking 15 and quantity 10. It asked whether I agreed.

**Exact prompt**

> I would prefer these weights:
>
> * Due date: 30 points
> * Customer importance: 25 points
> * Days overdue: 20 points
> * Blocking other orders: 15 points
> * Order quantity: 10 points
>
> Total: 100 points.
>
> My reasoning is that deadlines and customer importance should have the highest influence. However, an order that is already overdue should receive additional attention. Blocking other orders is also important because delays can affect the entire production process. Quantity matters, but it should not automatically make a large order more important than a critical small order.

**Relevant output**

```js
const POINTS = Object.freeze({
  dueDate: 30,
  delay: 20,
  customer: 25,
  blocksOtherOrders: 15,
  quantity: 10,
});
```

**How I used or changed it**

I moved 5 points from the due date to the delay, for the reasons above. Claude updated `priority.js` and the "Priority" section of this README, and ran the tests again.

### 7. Reviewing the design

**Exact prompt**

I sent Claude the same text as in entry 4, which asks for a review of my approach and the edge cases I might be missing.

**Relevant output**

Claude said the logic made sense and pointed out five gaps in the app: manual priority that never expires, customer importance set on each order, a "blocks other orders" tick that goes out of date, stock after reopening, and quantity below what is already made.

**How I used or changed it**

I had these added to the README as "Known limits", with how each could be fixed.

### 8. My own change to the status rules

I wrote this change to `backend/src/orders/orderStatus.js` myself, without AI. `canTransition` now returns `false` for an unknown status instead of failing, using a new `isValidStatus` function, and the lists of allowed statuses are frozen so they can't be changed by accident. Claude then ran the tests and reviewed it.
