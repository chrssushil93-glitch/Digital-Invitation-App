"use client";
import { useState, useSyncExternalStore } from "react";
import Icon from "@/components/Icon";
import { installState, promptInstall, serverInstallState, subscribeInstall } from "@/lib/pwa";

const IOS_HINT = "In Safari, tap the Share button, then “Add to Home Screen”.";

/**
 * "Install the app", shown only where it can work: browsers that offer installation open their own
 * dialog; on iPhone and iPad it explains Add to Home Screen. Hidden once the app is installed and
 * inside the installed app. `row` is the phone sheet's row, `item` a footer list item.
 */
export default function InstallApp({ variant }: { variant: "row" | "item" }) {
  const state = useSyncExternalStore(subscribeInstall, installState, serverInstallState);
  const [hint, setHint] = useState(false);
  if (state === "none") return null;
  const onClick = () => {
    if (state === "prompt") void promptInstall();
    else setHint((h) => !h);
  };
  const expanded = state === "ios" ? hint : undefined;

  if (variant === "item") {
    return (
      <li>
        <button type="button" className="footlink" onClick={onClick} aria-expanded={expanded}>Install the app</button>
        {hint && <p className="note installhint" role="status">{IOS_HINT}</p>}
      </li>
    );
  }
  return (
    <div className="installrow">
      <button type="button" className="sheetrow" onClick={onClick} aria-expanded={expanded}>
        <Icon name="install" />
        <span>Install the app<small>Opens full screen from your home screen</small></span>
      </button>
      {hint && <p className="installhint" role="status">{IOS_HINT}</p>}
    </div>
  );
}
