import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectOs, type Os } from "@/lib/assets";
import { cn } from "@/lib/utils";

interface Props {
  /** The download page. */
  page: string;
  labels: { downloadFor: string; downloadFabriq: string; os: Record<Os, string> };
  size?: "default" | "lg";
  className?: string;
}

/**
 * The download button: it names the visitor's system and opens the download page at that system's installers, where
 * the licence is stated. Phones and unknown systems get "Download Fabriq" and the whole page.
 */
export default function DownloadButton({ page, labels, size = "lg", className }: Props) {
  const [os, setOs] = useState<Os | null>(null);
  useEffect(() => {
    setOs(detectOs(navigator as Navigator & { userAgentData?: { platform?: string } }));
  }, []);
  const label = os ? labels.downloadFor.replace("{os}", labels.os[os]) : labels.downloadFabriq;
  return (
    <Button asChild size={size} className={cn("shadow-float", className)}>
      <a href={os ? `${page}#${os}` : page} data-os={os ?? undefined}>
        <Download aria-hidden="true" />
        {label}
      </a>
    </Button>
  );
}
