CREATE TABLE IF NOT EXISTS orders (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name        TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  customer_name       TEXT    NOT NULL DEFAULT '' CHECK (length(customer_name) <= 120),
  customer_importance TEXT    NOT NULL DEFAULT 'Standard'
                              CHECK (customer_importance IN ('Standard', 'Important', 'Key')),
  blocks_other_orders INTEGER NOT NULL DEFAULT 0 CHECK (blocks_other_orders IN (0, 1)),
  quantity            INTEGER NOT NULL CHECK (quantity > 0),
  status              TEXT    NOT NULL DEFAULT 'Pending'
                              CHECK (status IN ('Pending', 'In Progress', 'On Hold', 'Completed', 'Cancelled')),
  priority_override   TEXT    CHECK (priority_override IN ('High', 'Medium', 'Low')), -- NULL = automatic
  due_date            TEXT    NOT NULL, -- YYYY-MM-DD, which also sorts correctly as text
  version             INTEGER NOT NULL DEFAULT 1, -- goes up on every change, to detect clashes
  created_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date, id);
CREATE INDEX IF NOT EXISTS idx_orders_status_due_date ON orders (status, due_date, id);

-- One row per change, never updated or deleted.
CREATE TABLE IF NOT EXISTS order_activity (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders (id),
  change     TEXT    NOT NULL CHECK (change IN ('created', 'status', 'quantity', 'priority')),
  old_value  TEXT,
  new_value  TEXT,
  reason     TEXT,
  username   TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_order_activity_order ON order_activity (order_id, id);
