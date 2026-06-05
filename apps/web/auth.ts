import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Email allowlist — only these addresses may sign in. Empty list = allow any
// successful Google login (handy for first-run/dev; set ALLOWED_EMAILS in prod).
const allowed = (process.env.ALLOWED_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

// JWT sessions keep the middleware edge-safe (no DB/Prisma call on every request).
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  trustHost: true,
  providers: [Google],
  pages: { signIn: "/signin" },
  callbacks: {
    signIn({ user }) {
      if (allowed.length === 0) return true;
      return !!user.email && allowed.includes(user.email.toLowerCase());
    },
    // Used by the middleware to gate every protected route.
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
});
