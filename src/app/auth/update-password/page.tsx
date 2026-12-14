import { UpdatePasswordForm } from "@/app/auth/update-password/update-password-form";

export default function UpdatePasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-sand px-6 py-14">
      <section className="w-full max-w-md rounded-[30px] border border-line bg-white p-7 shadow-card sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">Account security</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Set your password</h1>
        <p className="mt-3 text-sm leading-6 text-muted">Choose a password for your business workspace account.</p>
        <div className="mt-8"><UpdatePasswordForm /></div>
      </section>
    </main>
  );
}
