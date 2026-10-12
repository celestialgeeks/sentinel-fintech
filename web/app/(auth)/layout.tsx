import { NeuralBackground } from "@/components/ui/neural-background";
import { SentinelLogo } from "@/components/ui/sentinel-logo";

/**
 * Chrome shared by `/login`, `/signup`, and `/auth/callback`.
 *
 * The left column exists because a merchant arriving here has usually been sent
 * by a bot's `merchant_id` mismatch or a compliance question, not by curiosity —
 * stating what the desk shows and what it never touches answers the question the
 * form itself cannot. The disclaimer repeats the site-wide compliance line:
 * Sentinel advises, it does not file anything with anyone.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-canvas text-foreground">
      <NeuralBackground />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-10 px-6 py-8 lg:flex-row lg:items-center lg:gap-16 lg:py-12">
        <div className="flex flex-1 flex-col justify-center gap-8">
          <SentinelLogo />

          <div>
            <h1 className="font-serif text-3xl italic leading-tight text-ink-50 sm:text-4xl">
              The desk you land on after the verdict.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-300">
              Every guarded order, the evidence behind its ALLOW, HOLD or BLOCK, the rupees sitting
              in quarantine, and the case file you hand a bank — in one workspace per P2P account.
            </p>
          </div>

          <dl className="grid max-w-md gap-x-8 gap-y-4 sm:grid-cols-2">
            {[
              ["Credentials", "Passwords are held by Supabase Auth. Sentinel never stores one."],
              ["Scoping", "A login sees only the workspaces its own memberships name."],
              ["Sessions", "Access tokens expire hourly and rotate on use."],
              ["Records", "Read-only over the guard ledger. Nothing here files with anyone."],
            ].map(([term, detail]) => (
              <div key={term}>
                <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">{term}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-ink-500">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="w-full max-w-md shrink-0">
          <div className="liquid-glass glass-card rounded-2xl p-6 sm:p-8">{children}</div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-500">
            Advisory tooling for registered merchants. Not legal or compliance advice, and no
            substitute for your own AML obligations.
          </p>
        </div>
      </div>
    </div>
  );
}
