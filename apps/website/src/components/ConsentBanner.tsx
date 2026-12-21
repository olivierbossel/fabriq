import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ASK_AGAIN, startAnalytics, stopAnalytics, storeChoice, storedChoice, type Choice } from "@/lib/consent";

interface Props {
  posthogKey: string | undefined;
  posthogHost: string;
  labels: { title: string; text: string; accept: string; refuse: string };
  privacyHref: string;
  privacyLabel: string;
}

/** The consent question, at the bottom of the window. Accept and Refuse have the same weight. */
export default function ConsentBanner({ posthogKey, posthogHost, labels, privacyHref, privacyLabel }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!posthogKey) return;
    const choice = storedChoice();
    if (choice === "accepted") void startAnalytics(posthogKey, posthogHost);
    else if (!choice) setOpen(true);
    const again = () => setOpen(true);
    window.addEventListener(ASK_AGAIN, again);
    return () => window.removeEventListener(ASK_AGAIN, again);
  }, [posthogKey, posthogHost]);

  if (!posthogKey || !open) return null;
  const choose = (choice: Choice) => {
    storeChoice(choice);
    setOpen(false);
    if (choice === "accepted") void startAnalytics(posthogKey, posthogHost);
    else void stopAnalytics();
  };
  return (
    <section role="dialog" aria-modal="false" aria-labelledby="consent-title" aria-describedby="consent-text"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-border bg-popover p-5 shadow-float sm:inset-x-6 sm:bottom-6">
      <h2 id="consent-title" className="text-base font-bold">{labels.title}</h2>
      <p id="consent-text" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {labels.text}{" "}
        <a href={privacyHref} className="font-medium text-primary-ink underline">{privacyLabel}</a>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => choose("refused")}>{labels.refuse}</Button>
        <Button variant="outline" onClick={() => choose("accepted")}>{labels.accept}</Button>
      </div>
    </section>
  );
}
