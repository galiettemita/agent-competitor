import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function SignIn() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-edge bg-panel p-8 text-center">
        <div className="mb-2 text-2xl font-semibold tracking-tight">
          Launch Radar
        </div>
        <p className="mb-8 text-sm text-muted">
          Private dashboard — sign in to continue.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/dashboard" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-lg bg-white px-4 py-2.5 font-medium text-ink transition hover:bg-gray-200"
          >
            Continue with Google
          </button>
        </form>
        <p className="mt-6 text-xs text-muted">
          Access is restricted to allowlisted accounts.
        </p>
      </div>
    </main>
  );
}
