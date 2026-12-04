import type { CompanyProfile } from "@timbr/engine";
import { FileText } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { InfoTip } from "./InfoTip";
import { intlOf, LOCALES, loadMessages, useI18n, type Locale } from "../i18n";
import { BundledFontData, pdfjs } from "../lib/drawing-file";
import { useProfile } from "../lib/profile-context";
import type { StoredQuote } from "../lib/projects";
import type { QrBillResult } from "../lib/qrbill";
import { documentNumber, quotePdf } from "../lib/quote-pdf";
import { exportName, saveDocument } from "../lib/export-file";

/** What the dialog needs: the stored quote, its project and the profile version it was priced with. */
export interface PdfTarget {
  stored: StoredQuote;
  project: { id: string; name: string; customer: string };
  priced: CompanyProfile;
}

/**
 * The quote PDF dialog (DESIGN.md: Overlays): the pages rendered by pdf.js on the left, the document language and the
 * QR-bill choice on the right, with what keeps the QR-bill off; Save PDF writes the file.
 */
export function QuotePdfDialog({ target, onClose, onOpenProfile }: { target: PdfTarget | null; onClose: () => void; onOpenProfile: () => void }) {
  const { t, locale } = useI18n();
  const p = t.pdf;
  const { profile: current } = useProfile();
  const [language, setLanguage] = useState<Locale>(locale);
  const [qrWanted, setQrWanted] = useState(true);
  const [doc, setDoc] = useState<{ bytes: Uint8Array; qr: QrBillResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const qrId = useId();
  const langId = useId();

  // A new document each time it is opened: the interface language first.
  useEffect(() => {
    if (target) {
      setLanguage(locale);
      setQrWanted(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  useEffect(() => {
    if (!target) {
      setDoc(null);
      return;
    }
    let live = true;
    setError(null);
    // The document's language may differ from the interface's: its dictionary is loaded on demand.
    loadMessages(language).then((docT) => quotePdf({
      quote: target.stored.quote, quoteId: target.stored.id, number: target.stored.number, projectId: target.project.id,
      project: { name: target.project.name, customer: target.project.customer },
      workshop: current ?? target.priced, priced: target.priced,
      language, t: docT, intl: intlOf(language), qrBill: qrWanted,
    })).then((r) => live && setDoc(r), (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [target, language, qrWanted, current]);

  const save = async () => {
    if (!target || !doc || saving) return;
    setSaving(true);
    const docT = await loadMessages(language);
    const name = exportName(docT, target.project.name, target.stored.number, "", "pdf");
    const saved = await saveDocument(t, { name, type: "application/pdf", filter: { name: "PDF", extension: "pdf" }, bytes: doc.bytes });
    setSaving(false);
    if (saved) onClose();
  };

  const qr = doc?.qr;
  const problems = qr && !qr.ok ? qr.problems : [];
  const unavailable = problems.length > 0;

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={p.cancel}
        className="flex h-[min(52rem,calc(100vh-3rem))] w-[min(68rem,calc(100vw-3rem))] max-w-none! flex-col gap-0 overflow-hidden p-0 sm:max-w-none">
        <DialogHeader className="border-b px-6 pt-4 pb-3 pr-12">
          <div className="flex items-center gap-2">
            <DialogTitle>{target ? p.title(target.stored.number) : ""}</DialogTitle>
            <InfoTip label={target ? p.title(target.stored.number) : ""}>{p.description}</InfoTip>
          </div>
          <DialogDescription className="sr-only">{p.description}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          <section aria-label={p.preview} className="canvas-grid min-h-0 min-w-0 flex-1 overflow-auto bg-canvas">
            {error ? (
              <p className="p-5 text-xs font-medium text-foreground" role="alert">{p.error(error)}</p>
            ) : doc ? (
              <PdfPages bytes={doc.bytes} label={target ? documentNumber(target.project.id, target.stored.number) : ""} />
            ) : (
              <p className="p-5 text-xs text-muted-foreground" role="status">{p.rendering}</p>
            )}
          </section>

          <aside className="flex w-72 shrink-0 flex-col gap-5 overflow-auto border-l px-6 py-4">
            <div className="grid gap-1">
              <Label htmlFor={langId}>{p.language}</Label>
              <Select value={language} onValueChange={(v) => setLanguage(v as Locale)}>
                <SelectTrigger id={langId} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LOCALES.map((l) => <SelectItem key={l.code} value={l.code} lang={l.code}>{l.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center gap-2.5">
                <Checkbox id={qrId} checked={qrWanted && !unavailable} disabled={unavailable}
                  onCheckedChange={(v) => setQrWanted(v === true)} />
                <Label htmlFor={qrId} className="text-sm font-normal text-foreground">{p.qrBill}</Label>
                <InfoTip label={p.qrBill}>{p.qrBillHint}</InfoTip>
              </div>
              {problems.length > 0 && (
                <div className="grid gap-1.5 rounded-lg border bg-muted/40 px-3 py-2.5 text-xs" role="status">
                  <p className="font-medium text-foreground">{p.noQrBill}</p>
                  <ul className="grid list-disc gap-0.5 pl-4 text-muted-foreground">
                    {problems.map((x) => <li key={x}>{p.problem[x]}</li>)}
                  </ul>
                  {problems.some((x) => x !== "no_price" && x !== "currency") && (
                    <Button variant="link" size="sm" className="h-auto justify-start p-0 text-xs text-primary-ink" onClick={onOpenProfile}>{p.openProfile}</Button>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>

        <DialogFooter className="border-t px-6 py-3">
          <Button variant="ghost" onClick={onClose}>{p.cancel}</Button>
          <Button onClick={() => void save()} aria-disabled={!doc || saving || undefined}
            className={cn("aria-disabled:cursor-not-allowed aria-disabled:opacity-50")}>
            <FileText />
            {saving ? p.saving : p.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Every page of the PDF as a canvas, rendered by pdf.js at the panel's width (sharp on high-density screens). */
function PdfPages({ bytes, label }: { bytes: Uint8Array; label: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    const el = box.current;
    if (!el) return;
    void (async () => {
      const lib = await pdfjs();
      const pdf = await lib.getDocument({ data: bytes.slice(), BinaryDataFactory: BundledFontData }).promise;
      if (!live) return;
      const width = Math.max(320, el.clientWidth - 48);
      const canvases: HTMLCanvasElement[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = (width / base.width) * Math.min(2, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.style.width = `${width}px`;
        canvas.className = "mx-auto block rounded-sm bg-white shadow-[0_1px_3px_rgb(0_0_0/0.12),0_6px_20px_-8px_rgb(0_0_0/0.25)]";
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `${label} · ${i}/${pdf.numPages}`);
        await page.render({ canvas, viewport, background: "#ffffff" }).promise;
        page.cleanup();
        canvases.push(canvas);
      }
      if (!live) return;
      el.replaceChildren(...canvases);
      setCount(pdf.numPages);
      void pdf.cleanup();
    })();
    return () => {
      live = false;
    };
  }, [bytes, label]);

  return (
    <div className="grid gap-2 py-5">
      <div ref={box} className="grid gap-5 px-6" />
      {count > 0 && <p className="text-center text-2xs text-muted-foreground">{t.pdf.pages(count)}</p>}
    </div>
  );
}
