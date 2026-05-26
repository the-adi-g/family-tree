import { Card } from "@/components/design/Card";
import { SectionLabel } from "@/components/design/Label";
import { Button } from "@/components/design/Button";
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-3 max-w-2xl">
        <span className="small-caps">Welcome</span>
        <h1
          className="font-display text-[44px] md:text-[56px] leading-[1.04] tracking-tight"
          style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 50" }}
        >
          A quiet place to keep <em className="italic font-light">everyone</em>{" "}
          who matters.
        </h1>
        <p className="text-foreground-soft text-[16px] leading-relaxed max-w-xl mt-2">
          Search a name, follow a thread, calculate how exactly you&apos;re
          related to someone you&apos;ve only ever met at weddings. This is your
          family&apos;s private archive.
        </p>
      </header>

      <section>
        <SectionLabel>You</SectionLabel>
        <Card className="p-6 flex items-center gap-5">
          <div
            className="h-16 w-16 rounded-[8px] grid place-items-center font-display text-[22px] tabular"
            style={{
              background: "var(--photo-tint)",
              color: "var(--foreground-soft)",
              border: "1px solid var(--rule)",
            }}
          >
            AG
          </div>
          <div className="flex-1">
            <div className="font-display text-[22px] leading-tight">
              Link your account
            </div>
            <p className="text-foreground-soft text-[14px] mt-0.5">
              Pick which person in the tree is you — so the app can tell you how
              you&apos;re related to everyone else.
            </p>
          </div>
          <Link href="/settings">
            <Button variant="secondary">Open Settings</Button>
          </Link>
        </Card>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5">
          <SectionLabel>Directory</SectionLabel>
          <p className="text-foreground-soft text-[14px] leading-relaxed">
            Every person in the family, in one searchable list.
          </p>
          <Link
            href="/people"
            className="inline-block mt-3 text-[13px] text-accent hover:text-accent-hover"
          >
            Browse →
          </Link>
        </Card>
        <Card className="p-5">
          <SectionLabel>Tree</SectionLabel>
          <p className="text-foreground-soft text-[14px] leading-relaxed">
            See the shape of the whole family at a glance. Pan, zoom, and focus
            on any branch.
          </p>
          <Link
            href="/tree"
            className="inline-block mt-3 text-[13px] text-accent hover:text-accent-hover"
          >
            Visit →
          </Link>
        </Card>
        <Card className="p-5">
          <SectionLabel>Compare</SectionLabel>
          <p className="text-foreground-soft text-[14px] leading-relaxed">
            Pick any two people and find out exactly how they&apos;re related.
          </p>
          <Link
            href="/compare"
            className="inline-block mt-3 text-[13px] text-accent hover:text-accent-hover"
          >
            Compare →
          </Link>
        </Card>
      </section>

      <section className="border-t border-rule pt-8">
        <SectionLabel>Need help?</SectionLabel>
        <p className="text-foreground-soft text-[15px] leading-relaxed max-w-xl">
          If there are any issues, or if you or a relative needs access, please
          reach out:{" "}
          <a
            href="mailto:owner@example.com"
            className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
          >
            owner@example.com
          </a>
          .
        </p>
      </section>
    </div>
  );
}
