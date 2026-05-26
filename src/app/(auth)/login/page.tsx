import { Field } from "@/components/design/Field";
import { Button } from "@/components/design/Button";
import { signIn } from "@/lib/auth/config";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; from?: string }>;
}) {
  const sp = await searchParams;
  const sent = sp.sent === "1";

  return (
    <div className="min-h-screen grid place-items-center px-6 page-fade">
      <div className="w-full max-w-md flex flex-col gap-10">
        <div className="text-center flex flex-col gap-3">
          <span className="small-caps">A private archive</span>
          <h1
            className="font-display text-[44px] leading-[1.05] tracking-tight"
            style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 80" }}
          >
            <span className="italic font-light">The</span> Family{" "}
            <span className="italic font-light">Archive</span>
          </h1>
          <p className="text-foreground-soft text-[15px] mt-1">
            {sent
              ? "If the email is invited, a sign-in link is on the way. Check your inbox."
              : "Enter your email and we'll send you a sign-in link."}
          </p>
        </div>

        {!sent && (
          <form
            action={async (formData) => {
              "use server";
              const email = String(formData.get("email") ?? "").trim();
              if (!email) return;
              await signIn("resend", {
                email,
                redirectTo: sp.from ?? "/",
              });
            }}
            className="flex flex-col gap-6"
          >
            <Field
              label="Email"
              type="email"
              name="email"
              placeholder="you@example.com"
              autoFocus
              required
            />
            <Button size="lg" type="submit" className="w-full">
              Send sign-in link
            </Button>
          </form>
        )}

        <p className="text-center text-[13px] text-foreground-soft">
          Access is limited to invited family.
          <br />
          Need access?{" "}
          <a
            href="mailto:owner@example.com"
            className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
          >
            owner@example.com
          </a>
        </p>
      </div>
    </div>
  );
}
