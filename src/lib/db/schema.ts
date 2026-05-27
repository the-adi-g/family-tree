import {
  pgTable,
  uuid,
  text,
  boolean,
  date,
  timestamp,
  pgEnum,
  primaryKey,
  uniqueIndex,
  jsonb,
  integer,
  check,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";

/* ───────── Enums ───────── */

export const genderEnum = pgEnum("gender", [
  "male",
  "female",
  "other",
  "unknown",
]);

export const parentKindEnum = pgEnum("parent_kind", [
  "biological",
  "adoptive",
  "step",
]);

export const partnershipKindEnum = pgEnum("partnership_kind", [
  "marriage",
  "partnership",
]);

export const partnershipStatusEnum = pgEnum("partnership_status", [
  "current",
  "former",
  "widowed",
]);

export const userRoleEnum = pgEnum("user_role", ["admin", "viewer"]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
]);

/* ───────── Persons ───────── */

export const persons = pgTable(
  "persons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    maidenName: text("maiden_name"),
    nickname: text("nickname"),
    gender: genderEnum("gender").notNull().default("unknown"),
    dob: date("dob"),
    dod: date("dod"),
    isLiving: boolean("is_living").notNull().default(true),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    photoUrl: text("photo_url"),
    birthplace: text("birthplace"),
    occupation: text("occupation"),
    bio: text("bio"),
    createdBy: uuid("created_by").references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    // invariant: if dod is set, the person must not be marked living
    livingConsistent: check(
      "persons_living_consistent",
      sql`${t.dod} IS NULL OR ${t.isLiving} = false`,
    ),
  }),
);

/* ───────── parent_child edges (child → parent, directed) ───────── */

export const parentChild = pgTable(
  "parent_child",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    childId: uuid("child_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    kind: parentKindEnum("kind").notNull().default("biological"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    childParentUnique: uniqueIndex("parent_child_child_parent_unique").on(
      t.childId,
      t.parentId,
    ),
    notSelf: check("parent_child_not_self", sql`${t.childId} <> ${t.parentId}`),
  }),
);

/* ───────── partnerships (undirected, canonicalized a < b) ───────── */

export const partnerships = pgTable(
  "partnerships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personAId: uuid("person_a_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    personBId: uuid("person_b_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    kind: partnershipKindEnum("kind").notNull().default("marriage"),
    status: partnershipStatusEnum("status").notNull().default("current"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    pairUnique: uniqueIndex("partnerships_pair_unique").on(
      t.personAId,
      t.personBId,
    ),
    canonicalOrder: check(
      "partnerships_canonical_order",
      sql`${t.personAId} < ${t.personBId}`,
    ),
  }),
);

/* ───────── NextAuth tables ───────── */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("emailVerified", {
    mode: "date",
    withTimezone: true,
  }),
  image: text("image"),
  role: userRoleEnum("role").notNull().default("viewer"),
  personId: uuid("person_id").references((): AnyPgColumn => persons.id, {
    onDelete: "set null",
  }),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (a) => ({
    pk: primaryKey({ columns: [a.provider, a.providerAccountId] }),
  }),
);

export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: uuid("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});

/* ───────── Allowlist ───────── */

export const invitedEmails = pgTable("invited_emails", {
  email: text("email").primaryKey(),
  role: userRoleEnum("role").notNull().default("viewer"),
  invitedBy: uuid("invited_by").references(() => users.id, {
    onDelete: "set null",
  }),
  invitedAt: timestamp("invited_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* ───────── Pending access requests ───────── */

export const accessRequests = pgTable("access_requests", {
  email: text("email").primaryKey(),
  name: text("name"),
  image: text("image"),
  requestedAt: timestamp("requested_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* ───────── Audit log ───────── */

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id"),
  action: auditActionEnum("action").notNull(),
  diff: jsonb("diff"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────── Relations (for Drizzle relational queries) ───────── */

export const personsRelations = relations(persons, ({ many }) => ({
  parentsOf: many(parentChild, { relationName: "child" }),
  childrenOf: many(parentChild, { relationName: "parent" }),
}));

export const parentChildRelations = relations(parentChild, ({ one }) => ({
  child: one(persons, {
    fields: [parentChild.childId],
    references: [persons.id],
    relationName: "child",
  }),
  parent: one(persons, {
    fields: [parentChild.parentId],
    references: [persons.id],
    relationName: "parent",
  }),
}));

export const usersRelations = relations(users, ({ one }) => ({
  person: one(persons, {
    fields: [users.personId],
    references: [persons.id],
  }),
}));

/* ───────── Inferred types ───────── */

export type Person = typeof persons.$inferSelect;
export type NewPerson = typeof persons.$inferInsert;
export type ParentChild = typeof parentChild.$inferSelect;
export type Partnership = typeof partnerships.$inferSelect;
export type User = typeof users.$inferSelect;
export type InvitedEmail = typeof invitedEmails.$inferSelect;
export type AccessRequest = typeof accessRequests.$inferSelect;
export type AuditLogEntry = typeof auditLog.$inferSelect;
