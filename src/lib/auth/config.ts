import NextAuth, { type DefaultSession } from "next-auth";
import Resend from "next-auth/providers/resend";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";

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
        const allowed = await db
          .select()
          .from(schema.invitedEmails)
          .where(eq(schema.invitedEmails.email, email))
          .limit(1);
        if (allowed.length === 0) return;

        const resend = await import("resend");
        const client = new resend.Resend(provider.apiKey as string);
        await client.emails.send({
          from: provider.from as string,
          to: email,
          subject: "Your sign-in link — The Family Archive",
          text: `Sign in to The Family Archive: ${url}\n\nThis link expires in 24 hours. If you didn't request it, ignore this email.`,
        });
      },
    }),
  ],
  pages: {
    signIn: "/login",
    verifyRequest: "/login?sent=1",
  },
  callbacks: {
    async signIn({ user }) {
      // Belt + suspenders: deny sign-in if the email is not on the allowlist.
      if (!user.email) return false;
      const email = user.email.toLowerCase().trim();
      const allowed = await db
        .select()
        .from(schema.invitedEmails)
        .where(eq(schema.invitedEmails.email, email))
        .limit(1);
      if (allowed.length === 0) return false;
      // Apply role from the allowlist on first sign-in.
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
