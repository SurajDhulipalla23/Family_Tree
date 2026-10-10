import { LogoMark } from "./Icons";

/** The evergreen card used by the pages people see before they are in: invite and personal links. */
export function FrontDoor({ children }: { children: React.ReactNode }) {
  return (
    <div className="ft-evergreen flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-lg flex-col items-start rounded-3xl border border-line bg-surface/70 p-7 shadow-pop backdrop-blur sm:p-10">
        <LogoMark className="mb-7 h-10 w-10 rounded-[11px] ring-1 ring-white/15" />
        {children}
      </div>
    </div>
  );
}

/** Shown instead of a join button when the site owner has not finished setting the site up. */
export function SetupNotice() {
  return (
    <p className="mt-6 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
      This site isn&apos;t fully set up yet, so nobody can join. If it&apos;s yours, add the{" "}
      <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> setting described in the README.
    </p>
  );
}
