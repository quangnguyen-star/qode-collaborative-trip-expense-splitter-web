import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { integer, pgTable, primaryKey, smallint, text, timestamp, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Schema is applied with `db:push` at startup; no migration files are committed.
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const trips = pgTable("trips", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  destination: text("destination"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  currency: text("currency").notNull(),
  inviteToken: text("invite_token").notNull().unique(),
  createdBy: text("created_by").notNull(),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const members = pgTable("members", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull().references(() => trips.id),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["owner", "member"] }).notNull(),
  sessionSecretHash: text("session_secret_hash").notNull(),
  removedAt: timestamp("removed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const items = pgTable("items", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull().references(() => trips.id),
  kind: text("kind", { enum: ["activity", "restaurant", "stay", "other"] }).notNull(),
  title: text("title").notNull(),
  notes: text("notes"),
  dayDate: text("day_date"),
  position: integer("position").notNull().default(0),
  status: text("status", { enum: ["proposed", "confirmed"] }).notNull().default("proposed"),
  createdBy: text("created_by").notNull().references(() => members.id),
  createdAt: createdAt(),
});

export const itemLinks = pgTable("item_links", {
  id: text("id").primaryKey(),
  itemId: text("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  label: text("label"),
});

export const votes = pgTable(
  "votes",
  {
    itemId: text("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
    memberId: text("member_id").notNull().references(() => members.id),
    value: smallint("value").notNull(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.memberId] }), check("votes_value_check", sql`${t.value} in (-1, 1)`)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id").notNull().references(() => trips.id),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    paidBy: text("paid_by").notNull().references(() => members.id),
    splitMode: text("split_mode", { enum: ["equal", "exact"] }).notNull(),
    createdBy: text("created_by").notNull().references(() => members.id),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
    updatedBy: text("updated_by").references(() => members.id),
  },
  (t) => [check("expenses_amount_check", sql`${t.amountCents} > 0`)],
);

export const expenseShares = pgTable(
  "expense_shares",
  {
    expenseId: text("expense_id").notNull().references(() => expenses.id, { onDelete: "cascade" }),
    memberId: text("member_id").notNull().references(() => members.id),
    shareCents: integer("share_cents").notNull(),
  },
  (t) => [primaryKey({ columns: [t.expenseId, t.memberId] })],
);

export const payments = pgTable("payments", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull().references(() => trips.id),
  fromMember: text("from_member").notNull().references(() => members.id),
  toMember: text("to_member").notNull().references(() => members.id),
  amountCents: integer("amount_cents").notNull(),
  createdAt: createdAt(),
});

// Zod schemas derived from the tables — keeps DB and validation in lockstep.
export const insertTripSchema = createInsertSchema(trips);
export const selectTripSchema = createSelectSchema(trips);
export const insertMemberSchema = createInsertSchema(members);
export const selectMemberSchema = createSelectSchema(members);
export const insertItemSchema = createInsertSchema(items);
export const selectItemSchema = createSelectSchema(items);
export const insertItemLinkSchema = createInsertSchema(itemLinks);
export const selectItemLinkSchema = createSelectSchema(itemLinks);
export const insertVoteSchema = createInsertSchema(votes);
export const selectVoteSchema = createSelectSchema(votes);
export const insertExpenseSchema = createInsertSchema(expenses);
export const selectExpenseSchema = createSelectSchema(expenses);
export const insertExpenseShareSchema = createInsertSchema(expenseShares);
export const selectExpenseShareSchema = createSelectSchema(expenseShares);
export const insertPaymentSchema = createInsertSchema(payments);
export const selectPaymentSchema = createSelectSchema(payments);
