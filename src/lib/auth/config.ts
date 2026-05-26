import NextAuth, { type DefaultSession } from "next-auth";
import Resend from "next-auth/providers/resend";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db, schema } from "@/lib/db/client";
import { and, eq } from "drizzle-orm";
import { isOwnerEmail, OWNER_SEED_PERSON } from "@/lib/constants";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "admin" | "viewer";
      personId: string | null;
    } & DefaultSession["user"];
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  }) as never,
  session: { strategy: "database", maxAge: 60 * 60 * 24 * 30 /* 30 days */ },
  providers: [
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY,
      from: process.env.AUTH_EMAIL_FROM,
      // Block the send entirely when the email isn't on the allowlist.
      // The signIn page still shows a generic "check your inbox" message,
      // so the response is identical for allowlisted vs. non-allowlisted
      // emails (no enumeration).
      async sendVerificationRequest({ identifier, url, provider }) {
        const email = identifier.toLowerCase().trim();
        if (!isOwnerEmail(email)) {
          const allowed = await db
            .select()
            .from(schema.invitedEmails)
            .where(eq(schema.invitedEmails.email, email))
            .limit(1);
          if (allowed.length === 0) return;
        }

        const apiKey = provider.apiKey as string | undefined;
        const isDev = process.env.NODE_ENV !== "production";

        // Dev mode (no Resend key OR not in production): log the magic link
        // to the server console so you can sign in without configuring email.
        if (isDev || !apiKey) {
          // eslint-disable-next-line no-console
          console.log(
            `\n\n📬  Magic link for ${email}\n    ${url}\n\n(Click or paste in your browser to sign in.)\n`,
          );
        }

        // If a real Resend key is set, also actually send the email.
        if (apiKey && apiKey !== "local_dev_no_send") {
          const resend = await import("resend");
          const client = new resend.Resend(apiKey);
          await client.emails.send({
            from: provider.from as string,
            to: email,
            subject: "Your sign-in link — The Family Archive",
            text: `Sign in to The Family Archive: ${url}\n\nThis link expires in 24 hours. If you didn't request it, ignore this email.`,
          });
        }
      },
    }),
  ],
  pages: {
    signIn: "/login",
    verifyRequest: "/login?sent=1",
  },
  callbacks: {
    async signIn({ user }) {
      // Belt + suspenders: deny sign-in if the email is not on the allowlist,
      // except for the hard-coded owner (always admin).
      if (!user.email) return false;
      const email = user.email.toLowerCase().trim();
      if (isOwnerEmail(email)) {
        if (user.id) {
          // Ensure admin role, and link to the seed Aditya person (creating
          // it if it doesn't exist yet).
          const u = await db
            .select()
            .from(schema.users)
            .where(eq(schema.users.id, user.id as string))
            .limit(1);
          let personId = u[0]?.personId ?? null;
          if (!personId) {
            const existing = await db
              .select()
              .from(schema.persons)
              .where(
                and(
                  eq(schema.persons.firstName, OWNER_SEED_PERSON.firstName),
                  eq(schema.persons.lastName, OWNER_SEED_PERSON.lastName),
                ),
              )
              .limit(1);
            if (existing.length > 0) {
              personId = existing[0]!.id;
            } else {
              const inserted = await db
                .insert(schema.persons)
                .values({
                  firstName: OWNER_SEED_PERSON.firstName,
                  lastName: OWNER_SEED_PERSON.lastName,
                  displayName: OWNER_SEED_PERSON.displayName,
                  gender: OWNER_SEED_PERSON.gender,
                  dob: OWNER_SEED_PERSON.dob,
                  isLiving: OWNER_SEED_PERSON.isLiving,
                })
                .returning({ id: schema.persons.id });
              personId = inserted[0]!.id;
            }
          }
          await db
            .update(schema.users)
            .set({ role: "admin", personId })
            .where(eq(schema.users.id, user.id as string));
        }
        return true;
      }
      const allowed = await db
        .select()
        .from(schema.invitedEmails)
        .where(eq(schema.invitedEmails.email, email))
        .limit(1);
      if (allowed.length === 0) return false;
      if (user.id) {
        await db
          .update(schema.users)
          .set({ role: allowed[0]!.role })
          .where(eq(schema.users.id, user.id as string));
      }
      return true;
    },
    async session({ session, user }) {
      // Load role + person_id and attach to the session
      const u = await db
        .select({
          role: schema.users.role,
          personId: schema.users.personId,
        })
        .from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);
      session.user.id = user.id;
      session.user.role = u[0]?.role ?? "viewer";
      session.user.personId = u[0]?.personId ?? null;
      return session;
    },
  },
});
