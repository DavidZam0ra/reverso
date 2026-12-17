import type { ReactNode } from "react";
import { SyncIndicator } from "@/client/offline/SyncIndicator";
import { Nav } from "@/ui/Nav";

/**
 * Only the frame: every page calls requireAccount() itself, because layouts do not run again on navigation.
 * There is no loading.tsx either: it would answer 200 before the session is checked, and the service
 * worker would keep that page. Views show their Skeleton in a Suspense below requireAccount().
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-sidebar">
      <SyncIndicator />
      {children}
      <Nav />
    </div>
  );
}
