import { Field } from "@/components/design/Field";
import { Button } from "@/components/design/Button";
import { signIn } from "@/lib/auth/config";
import { CONTACT_URL } from "@/lib/constants";

const isDev = process.env.NODE_ENV !== "production";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const from = sp.from ?? "/";
  const errorMessage = (() => {
    if (!sp.error) return null;
    if (sp.error === "pending") {
      return "Your request has been recorded — the owner will approve you soon.";
    }
    if (sp.error === "AccessDenied") {
      return "This email isn't allowed yet. Ask the owner for access.";
    }
    return "Something went wrong signing you in. Try again.";
  })();

  return (
    <div className="min-h-screen grid place-items-center px-6 page-fade">
      <div className="w-full max-w-md flex flex-col gap-10">
        <div className="text-center flex flex-col gap-3">
          <span className="small-caps">A private archive</span>
          <h1
            className="font-display text-[56px] leading-[1.04] tracking-tight"
            style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 80" }}
          >
            Khaandaan
          </h1>
          <p className="text-foreground-soft text-[15px] mt-1">
            Sign in with your Google account.
          </p>
        </div>

        {errorMessage && (
          <p className="text-[13px] text-accent text-center -mt-4">
            {errorMessage}
          </p>
        )}

        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: from });
          }}
          className="flex flex-col gap-3"
        >
          <Button size="lg" type="submit" className="w-full">
            <span className="flex items-center justify-center gap-3">
              <GoogleIcon /> Sign in with Google
            </span>
          </Button>
        </form>

        {isDev && (
          <div className="flex flex-col gap-3 pt-6 border-t border-rule">
            <span className="small-caps text-center">Dev sign-in (local only)</span>
            <form
              action={async (formData) => {
                "use server";
                const email = String(formData.get("email") ?? "").trim();
                if (!email) return;
                await signIn("dev-credentials", { email, redirectTo: from });
              }}
              className="flex flex-col gap-4"
            >
              <Field
                label="Email"
                type="email"
                name="email"
                placeholder="you@example.com"
                defaultValue={process.env.BOOTSTRAP_ADMIN_EMAIL ?? ""}
                required
              />
              <Button type="submit" variant="secondary" className="w-full">
                Continue
              </Button>
            </form>
            <p className="text-[11px] text-foreground-faint text-center">
              Shown only when <code>NODE_ENV !== &quot;production&quot;</code>.
              Same allowlist gate applies.
            </p>
          </div>
        )}

        <p className="text-center text-[13px] text-foreground-soft">
          Access is limited to invited family.
          <br />
          Need access?{" "}
          <a
            href={CONTACT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
          >
            Get in touch
          </a>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.48h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}
