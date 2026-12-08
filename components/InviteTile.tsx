import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import DesignArt from "@/components/DesignArt";
import { asLang } from "@/lib/i18n";
import { catLabel, designBy } from "@/lib/designs";
import { inviteTitle } from "@/lib/studio";
import type { InviteRow, InviteStats } from "@/lib/studio-data";

/** Status badge used wherever an invitation is listed. */
export function StatusBadge({ status }: { status: InviteRow["status"] }) {
  if (status === "published") return <span className="badge live">Live</span>;
  if (status === "suspended") return <span className="badge off">Offline</span>;
  return <span className="badge draft">Draft</span>;
}

/**
 * One invitation as a sheet of stationery lying on the table: the card's artwork on top,
 * its status, names, occasion and date below, and either its numbers (live) or the next step (draft).
 */
export default function InviteTile({ invite: i, stats: s, next }: { invite: InviteRow; stats?: InviteStats; next?: string }) {
  const live = i.status === "published";
  return (
    <Link className="itile" href={`/studio/${i.id}`}>
      <span className="itart">
        <DesignArt d={designBy(i.design)} className="paper" lang={asLang(i.lang)} inv={i} />
      </span>
      <span className="itbody">
        <span className="itmeta">
          <StatusBadge status={i.status} />
          <span>{catLabel(i.occ) || "Invitation"}</span>
        </span>
        <span className="ittitle">{inviteTitle(i)}</span>
        {i.date_text && (
          <span className="itdate"><CalendarDays aria-hidden="true" />{i.date_text}</span>
        )}
        {live && s ? (
          <span className="itstats">
            <span><b className="tnum">{s.opened}</b> opened</span>
            <span><b className="tnum">{s.replies}</b> {s.replies === 1 ? "reply" : "replies"}</span>
            <span><b className="tnum">{s.coming}</b> coming</span>
          </span>
        ) : i.status === "suspended" ? (
          <span className="note">Taken offline by the site team</span>
        ) : (
          <span className="itnext">{next ?? "Finish and publish"}<ArrowRight aria-hidden="true" /></span>
        )}
      </span>
    </Link>
  );
}
