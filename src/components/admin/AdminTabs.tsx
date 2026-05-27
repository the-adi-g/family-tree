"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/design/Button";
import { Field } from "@/components/design/Field";
import { SectionLabel } from "@/components/design/Label";
import {
  inviteEmail,
  revokeInvite,
  linkUserToPerson,
  approveAccessRequest,
  denyAccessRequest,
} from "@/app/actions/admin";
import { cn } from "@/lib/utils";

interface Invite {
  email: string;
  role: "admin" | "viewer";
  invitedBy: string | null;
  invitedAt: string;
}
interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: "admin" | "viewer";
  personId: string | null;
  emailVerified: string | null;
}
interface PersonRef {
  id: string;
  displayName: string;
}
interface LogRow {
  id: string;
  actorUserId: string | null;
  entityType: string;
  entityId: string | null;
  action: "create" | "update" | "delete";
  diff: unknown;
  at: string;
}
interface PendingRow {
  email: string;
  name: string | null;
  image: string | null;
  requestedAt: string;
}

export function AdminTabs({
  invites,
  users,
  persons,
  log,
  pending,
}: {
  invites: Invite[];
  users: UserRow[];
  persons: PersonRef[];
  log: LogRow[];
  pending: PendingRow[];
}) {
  const [tab, setTab] = useState<"pending" | "invites" | "accounts" | "log">(
    pending.length > 0 ? "pending" : "invites",
  );

  return (
    <div>
      <nav className="flex gap-1 border-b border-rule mb-6">
        {(
          [
            ["pending", `Pending${pending.length ? ` (${pending.length})` : ""}`],
            ["invites", "Invitations"],
            ["accounts", "Linked accounts"],
            ["log", "Audit log"],
          ] as Array<[typeof tab, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              "h-9 px-4 text-[13px] tracking-wide border-b-2 -mb-px transition-colors duration-150",
              tab === k
                ? "border-accent text-foreground"
                : "border-transparent text-foreground-soft hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "pending" && <PendingTab pending={pending} />}
      {tab === "invites" && <InvitesTab invites={invites} />}
      {tab === "accounts" && (
        <AccountsTab users={users} persons={persons} />
      )}
      {tab === "log" && <LogTab log={log} users={users} persons={persons} />}
    </div>
  );
}

function PendingTab({ pending }: { pending: PendingRow[] }) {
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 max-w-3xl">
      <SectionLabel count={pending.length}>Access requests</SectionLabel>
      <p className="text-foreground-soft text-[13px]">
        These people tried to sign in with Google. Approving them adds the
        email to the allowlist; on their next sign-in they land in.
      </p>
      <ul className="divide-y divide-rule-soft border border-rule rounded-[8px] overflow-hidden">
        {pending.length === 0 && (
          <li className="px-4 py-6 text-foreground-faint text-center text-[13px]">
            No pending requests.
          </li>
        )}
        {pending.map((p) => (
          <li
            key={p.email}
            className="flex items-center gap-3 px-4 py-3 text-[14px]"
          >
            <div
              className="h-8 w-8 rounded-full overflow-hidden border border-rule grid place-items-center text-[11px] text-foreground-faint"
              style={{ background: "var(--photo-tint)" }}
            >
              {p.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image} alt="" className="w-full h-full object-cover" />
              ) : (
                (p.name ?? p.email)[0].toUpperCase()
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate">{p.name ?? p.email}</div>
              {p.name && (
                <div className="text-[11px] text-foreground-faint truncate">
                  {p.email}
                </div>
              )}
            </div>
            <span className="text-[11px] text-foreground-faint tabular">
              {new Date(p.requestedAt).toLocaleDateString()}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  await approveAccessRequest(p.email, "viewer");
                })
              }
              className="h-7 px-2 text-[11px] border border-rule rounded-sm text-foreground-soft hover:text-accent hover:border-accent disabled:opacity-50"
            >
              Approve viewer
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  await approveAccessRequest(p.email, "admin");
                })
              }
              className="h-7 px-2 text-[11px] border border-accent text-accent rounded-sm hover:bg-accent hover:text-background disabled:opacity-50"
            >
              Approve admin
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  await denyAccessRequest(p.email);
                })
              }
              className="h-7 px-2 text-[11px] border border-rule rounded-sm text-foreground-faint hover:text-accent disabled:opacity-50"
            >
              Deny
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function InvitesTab({ invites }: { invites: Invite[] }) {
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "viewer">("viewer");

  return (
    <div className="flex flex-col gap-8 max-w-3xl">
      <section>
        <SectionLabel>Invite someone</SectionLabel>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              await inviteEmail(email, role);
              setEmail("");
            });
          }}
          className="flex flex-wrap items-end gap-4"
        >
          <div className="flex-1 min-w-[260px]">
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="small-caps">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.currentTarget.value as never)}
              className="h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]"
            >
              <option value="viewer">viewer</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <Button type="submit" disabled={pending}>
            Send invite
          </Button>
        </form>
      </section>

      <section>
        <SectionLabel count={invites.length}>Active invites</SectionLabel>
        <ul className="divide-y divide-rule-soft border border-rule rounded-[8px] overflow-hidden">
          {invites.length === 0 && (
            <li className="px-4 py-6 text-foreground-faint text-center text-[13px]">
              No invitations yet.
            </li>
          )}
          {invites.map((i) => (
            <li
              key={i.email}
              className="flex items-center gap-3 px-4 py-2.5 text-[14px]"
            >
              <span className="flex-1 truncate">{i.email}</span>
              <span
                className={cn(
                  "text-[11px] uppercase tracking-wider px-1.5 py-0.5 rounded-sm border",
                  i.role === "admin"
                    ? "border-accent text-accent"
                    : "border-rule text-foreground-soft",
                )}
              >
                {i.role}
              </span>
              <span className="text-[12px] text-foreground-faint tabular">
                {new Date(i.invitedAt).toLocaleDateString()}
              </span>
              <form
                action={async () => {
                  await revokeInvite(i.email);
                }}
              >
                <button
                  type="submit"
                  className="h-7 px-2 text-[11px] border border-rule rounded-sm text-foreground-soft hover:text-accent hover:border-accent"
                >
                  Revoke
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AccountsTab({
  users,
  persons,
}: {
  users: UserRow[];
  persons: PersonRef[];
}) {
  const [pending, start] = useTransition();

  return (
    <div className="max-w-3xl">
      <SectionLabel count={users.length}>Accounts</SectionLabel>
      <ul className="divide-y divide-rule-soft border border-rule rounded-[8px] overflow-hidden">
        {users.length === 0 && (
          <li className="px-4 py-6 text-foreground-faint text-center text-[13px]">
            No one has signed in yet.
          </li>
        )}
        {users.map((u) => (
          <li key={u.id} className="flex items-center gap-3 px-4 py-2.5 text-[14px]">
            <div className="flex-1 min-w-0">
              <div className="truncate">{u.email}</div>
              {u.name && (
                <div className="text-[11px] text-foreground-faint">{u.name}</div>
              )}
            </div>
            <span
              className={cn(
                "text-[11px] uppercase tracking-wider px-1.5 py-0.5 rounded-sm border",
                u.role === "admin"
                  ? "border-accent text-accent"
                  : "border-rule text-foreground-soft",
              )}
            >
              {u.role}
            </span>
            <select
              defaultValue={u.personId ?? ""}
              onChange={(e) => {
                const v = e.currentTarget.value || null;
                start(async () => {
                  await linkUserToPerson(u.id, v);
                });
              }}
              className="h-8 px-2 border border-rule rounded-sm bg-transparent focus:border-accent focus:outline-none text-[12px] max-w-[180px]"
            >
              <option value="">— unlinked —</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {pending && (
        <p className="mt-2 text-[12px] text-foreground-faint">Saving…</p>
      )}
    </div>
  );
}

function LogTab({
  log,
  users,
  persons,
}: {
  log: LogRow[];
  users: UserRow[];
  persons: PersonRef[];
}) {
  const userName = (id: string | null) =>
    id ? (users.find((u) => u.id === id)?.email ?? id) : "system";
  const personName = (id: string | null) =>
    id ? (persons.find((p) => p.id === id)?.displayName ?? id) : null;

  return (
    <div className="max-w-3xl">
      <SectionLabel count={log.length}>Recent activity</SectionLabel>
      <ol className="border border-rule rounded-[8px] divide-y divide-rule-soft overflow-hidden">
        {log.length === 0 && (
          <li className="px-4 py-6 text-foreground-faint text-center text-[13px]">
            Nothing has been recorded yet.
          </li>
        )}
        {log.map((entry) => (
          <li key={entry.id} className="px-4 py-3 text-[13px]">
            <div className="flex items-baseline gap-2 text-foreground-soft">
              <span className="tabular text-[11px] text-foreground-faint min-w-[10ch]">
                {new Date(entry.at).toLocaleString()}
              </span>
              <span className="text-foreground">
                {userName(entry.actorUserId)}
              </span>
              <span className="italic font-light">{entry.action}d</span>
              <span className="text-foreground">{entry.entityType}</span>
              {entry.entityType === "person" && entry.entityId && (
                <span className="text-accent">
                  — {personName(entry.entityId)}
                </span>
              )}
            </div>
            <details className="mt-1">
              <summary className="text-[11px] text-foreground-faint cursor-pointer">
                diff
              </summary>
              <pre className="text-[11px] font-mono bg-surface p-2 mt-1 rounded-sm overflow-x-auto">
                {JSON.stringify(entry.diff, null, 2)}
              </pre>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
