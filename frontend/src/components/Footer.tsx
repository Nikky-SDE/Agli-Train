import { useEffect, useState } from "react";
import { call } from "../lib/api";
import { useText } from "../lib/i18n";

const PARTS = [["EventBridge + Lambda", "Checks trips every minute"], ["DynamoDB", "Saves trips and alerts"], ["SNS", "Sends one email"], ["Amplify + API Gateway", "Serves this page"]] as const;

export function Footer() {
  const { t } = useText(), [seen, setSeen] = useState(""), cloud = !!window.API_BASE;
  useEffect(() => {
    if (!cloud) return;
    const look = async () => {
      if (document.hidden) return;
      const { lastWatcherRun } = await call<{ lastWatcherRun?: number }>("GET", "/health").catch(() => ({ lastWatcherRun: undefined }));
      const ago = Math.max(0, Math.round(Date.now() / 1000 - (lastWatcherRun ?? 0)));
      setSeen(!lastWatcherRun ? "" : ago < 120 ? `Last check ${ago} s ago` : `Last check ${Math.round(ago / 60)} min ago`);
    };
    look();
    const timer = setInterval(look, 15_000);
    return () => clearInterval(timer);
  }, [cloud]);
  return (
    <footer id="aws" className="solid" tabIndex={-1}>
      <h2>{t(cloud ? "Runs on AWS" : "Built for AWS")}</h2>
      <p>{t(cloud ? seen : "This copy runs on a laptop, without AWS.")}</p>
      <ol>{PARTS.map(([name, job]) => <li key={name}><b>{name}</b> <span>{t(job)}</span></li>)}</ol>
    </footer>
  );
}
