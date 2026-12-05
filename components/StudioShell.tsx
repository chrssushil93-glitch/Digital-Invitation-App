import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Content of a studio page (the frame is app/studio/layout.tsx). An invitation's own page (`back`) gets a
 * link back to the list; it has the editor's save bar instead of the tab bar (TabBar leaves itself out there).
 */
export default function StudioShell({ back = false, children }: { back?: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <>
      {back && <Link className="backlink" href="/studio/invitations"><ArrowLeft aria-hidden="true" />My invitations</Link>}
      {children}
    </>
  );
}
