import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

declare module "next-auth" {
  interface Session {
    githubAccountId?: string;
  }
}

export function adminAuthConfigured() {
  return Boolean(
    process.env.AUTH_SECRET && process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET
    && /^[1-9]\d*$/.test(process.env.ADMIN_GITHUB_ACCOUNT_ID ?? ""),
  );
}

function isAllowedAccount(accountId?: string) {
  return Boolean(accountId && accountId === process.env.ADMIN_GITHUB_ACCOUNT_ID);
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  providers: [GitHub],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  callbacks: {
    signIn({ account }) {
      return account?.provider === "github" && isAllowedAccount(account.providerAccountId);
    },
    jwt({ token, account }) {
      if (account) token.githubAccountId = account.providerAccountId;
      return token;
    },
    session({ session, token }) {
      if (typeof token.githubAccountId === "string") session.githubAccountId = token.githubAccountId;
      return session;
    },
  },
});

export async function getAdminAccount() {
  if (!adminAuthConfigured()) return null;
  const accountId = (await auth())?.githubAccountId;
  return isAllowedAccount(accountId) ? accountId ?? null : null;
}
