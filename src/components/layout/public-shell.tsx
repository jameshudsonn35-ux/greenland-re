import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { PublicHeader } from "./public-header";
import { PublicFooter } from "./public-footer";

export async function PublicShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const headerUser = user
    ? {
        name: user.name,
        avatarColor: user.avatarColor,
        avatarPicture: user.avatarPicture,
        role: user.role,
        balanceLabel: formatMoney(user.wallet.balanceCents, user.preferredCurrency),
      }
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-txt">
      <PublicHeader user={headerUser} />
      <main id="main" className="mx-auto w-full max-w-content flex-1 px-3 py-6 sm:px-5 lg:px-7">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
