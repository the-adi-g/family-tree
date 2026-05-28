import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { db, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";
import { isOwnerEmail, OWNER_SEED_PERSON } from "@/lib/constants";
import { logInfo } from "@/lib/log";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "admin" | "viewer";
      personId: string | null;
    } & DefaultSession["user"];
  }
}

const isDev = process.env.NODE_ENV !== "production";

/**
 * Auth providers:
 *   - Google OAuth (always available)
 *   - Credentials (email-only, dev/test only) — lets you sign in locally
 *     without a Google client by typing any email. The same allowlist
 *     gate still applies, so unrelated emails get bounced.
 */
const providers = [
  Google({
    clientId: process.env.AUTH_GOOGLE_ID,
    clientSecret: process.env.AUTH_GOOGLE_SECRET,
    allowDangerousEmailAccountLinking: true,
  }),
];

if (isDev) {
  providers.push(
    Credentials({
      id: "dev-credentials",
      name: "Dev sign-in",
      credentials: { email: { label: "Email", type: "email" } },
      async authorize(c) {
        const email =
          typeof c?.email === "string" ? c.email.toLowerCase().trim() : "";
        if (!email) return null;
        // We return a minimal "user" shape; the signIn callback enforces the
        // allowlist + does any DB-side linking.
        return { id: email, email, name: email } as never;
      },
    }) as never,
  );
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  // JWT sessions are required when a Credentials provider is in the mix.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 /* 30 days */ },
  providers,
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase().trim() ?? "";
      if (!email) return false;

      // 1. Owner: always allowed, always admin, link to seed person if exists.
      if (isOwnerEmail(email)) {
        await ensureUserRow(email, "admin", user.name ?? null, user.image ?? null);
        return true;
      }

      // 2. Allowlisted invitee: allowed at the role specified in invited_emails.
      const allowed = await db
        .select()
        .from(schema.invitedEmails)
        .where(eq(schema.invitedEmails.email, email))
        .limit(1);
      if (allowed.length > 0) {
        await ensureUserRow(
          email,
          allowed[0]!.role,
          user.name ?? null,
          user.image ?? null,
        );
        return true;
      }

      // 3. Otherwise: record the access request so the owner can approve
      //    them in /admin → Pending, and deny the sign-in.
      await db
        .insert(schema.accessRequests)
        .values({
          email,
          name: user.name ?? null,
          image: user.image ?? null,
        })
        .onConflictDoUpdate({
          target: schema.accessRequests.email,
          set: {
            name: user.name ?? null,
            image: user.image ?? null,
            requestedAt: new Date(),
          },
        });
      return "/login?error=pending";
    },
    async jwt({ token, user }) {
      // First call after signIn: capture the email.
      if (user?.email) token.email = user.email;
      return token;
    },
    async session({ session, token }) {
      const email = (token.email as string | undefined)?.toLowerCase().trim();
      if (!email) {
        session.user.id = "";
        session.user.role = "viewer";
        session.user.personId = null;
        return session;
      }
      const u = (
        await db
          .select({
            id: schema.users.id,
            role: schema.users.role,
            personId: schema.users.personId,
            email: schema.users.email,
          })
          .from(schema.users)
          .where(eq(schema.users.email, email))
          .limit(1)
      )[0];
      if (!u) {
        // A valid JWT email with no matching users row: the user was removed
        // or the row hasn't been provisioned yet. We fall back to viewer, but
        // log it because this silently downgrades admins → intermittent 404s
        // on admin-only resources.
        logInfo("auth", "session email has no users row; defaulting to viewer", {
          email,
        });
      }
      session.user.id = u?.id ?? "";
      session.user.email = email;
      session.user.role = u?.role ?? "viewer";
      session.user.personId = u?.personId ?? null;
      return session;
    },
  },
});

/**
 * Ensure a `users` row exists for this email with the right role. Also link
 * the owner to Aditya's seed person on first login if available.
 */
async function ensureUserRow(
  email: string,
  role: "admin" | "viewer",
  name: string | null,
  image: string | null,
) {
  const existing = (
    await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1)
  )[0];

  if (!existing) {
    let personId: string | null = null;
    if (isOwnerEmail(email)) {
      const aditya = await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.firstName, OWNER_SEED_PERSON.firstName))
        .limit(1);
      personId = aditya[0]?.id ?? null;
    }
    await db.insert(schema.users).values({
      email,
      name,
      image,
      role,
      personId,
    });
    return;
  }

  const updates: Partial<typeof schema.users.$inferInsert> = {};
  if (existing.role !== role) updates.role = role;
  if (name && !existing.name) updates.name = name;
  if (image && !existing.image) updates.image = image;
  if (!existing.personId && isOwnerEmail(email)) {
    const aditya = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.firstName, OWNER_SEED_PERSON.firstName))
      .limit(1);
    if (aditya[0]) updates.personId = aditya[0].id;
  }
  if (Object.keys(updates).length > 0) {
    await db.update(schema.users).set(updates).where(eq(schema.users.id, existing.id));
  }
}
