import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import type { ConversionTarget } from "../../lib/conversion/commit";
import type { ConversionOrigin } from "../../lib/conversion/context";
import type { ProjectSummary } from "../../lib/projects";
import { freeName, nameTaken } from "../../lib/project-names";
import { InfoTip } from "../InfoTip";
import { NameTaken } from "../NameTaken";

type Choice = "update" | "open" | "other" | "new";

/**
 * Validate… (DESIGN.md: Conversion workspace): the meuble's name and where it goes — the meuble it was reopened from,
 * the open project, another stored project (a searchable list) or a new project.
 */
export function ValidateDialog({ open, onOpenChange, unitName, fileBase, origin, openProject, projects, onConfirm, rules = [] }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Default meuble name: the first cabinet's name, else the file's. */
  unitName: string;
  fileBase: string;
  origin: ConversionOrigin | undefined;
  /** The project open in the window, if any. */
  openProject: { id: string; name: string; customer: string } | null;
  projects: ProjectSummary[];
  /** Rule suggestions still waiting for a decision, by version: the ticked ones are kept on confirm. */
  rules?: ReadonlyArray<{ n: number; text: string }>;
  onConfirm: (target: ConversionTarget, unitName: string, keepRules: number[]) => Promise<void>;
}) {
  const { t } = useI18n();
  const d = t.conversion.dialog;
  const id = useId();
  // With no project open, a new project is the choice that is ready at once (another project needs a pick).
  const first: Choice = origin ? "update" : openProject ? "open" : "new";
  const [choice, setChoice] = useState<Choice>(first);
  const [name, setName] = useState(unitName);
  const [other, setOther] = useState<string | null>(null);
  const [project, setProject] = useState({ name: freeName(projects, fileBase), customer: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [keep, setKeep] = useState<ReadonlySet<number>>(new Set());
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setChoice(first);
    setName(unitName);
    setOther(null);
    setProject({ name: freeName(projects, fileBase), customer: openProject?.customer ?? "" });
    setError(null);
    setKeep(new Set(rules.map((r) => r.n)));
    // Reset when opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const others = projects.filter((p) => p.id !== openProject?.id);
  const taken = choice === "new" ? nameTaken(projects, project.name) : null;
  const target: ConversionTarget | null =
    choice === "update" && origin ? { kind: "update", projectId: origin.projectId, meubleId: origin.meubleId }
    : choice === "open" && openProject ? { kind: "add", projectId: openProject.id }
    : choice === "other" && other ? { kind: "add", projectId: other }
    : choice === "new" && project.name.trim() && !taken ? { kind: "new", name: project.name.trim(), customer: project.customer.trim(), notes: "" }
    : null;
  const ready = target !== null && (choice === "update" || name.trim() !== "");

  const submit = async () => {
    if (!ready || !target || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(target, name.trim(), rules.filter((r) => keep.has(r.n)).map((r) => r.n));
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const option = (value: Choice, label: string, extra?: React.ReactNode) => (
    <div className={cn("grid gap-3 rounded-lg border px-3.5 py-3 transition-colors", choice === value ? "border-highlight bg-primary-soft/50" : "border-input")}>
      <div className="flex items-center gap-2.5">
        <RadioGroupItem value={value} id={`${id}-${value}`} />
        <Label htmlFor={`${id}-${value}`} className="min-w-0 flex-1 cursor-pointer text-sm font-medium text-foreground">
          <span className="break-words">{label}</span>
        </Label>
      </div>
      {choice === value && extra}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg" closeLabel={t.shell.close}
        onOpenAutoFocus={(e) => { e.preventDefault(); (nameRef.current ?? (e.currentTarget as HTMLElement).querySelector<HTMLElement>("button[type=submit]"))?.focus(); }}>
        <form className="grid min-w-0 gap-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}
          // ↵ on a choice confirms it, as in a field.
          onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).getAttribute("role") === "radio" && ready && !busy) { e.preventDefault(); void submit(); } }}>
          <DialogHeader>
            <div className="flex items-center gap-2">
              <DialogTitle>{d.title}</DialogTitle>
              <InfoTip label={d.title}>{d.description}</InfoTip>
            </div>
            <DialogDescription className="sr-only">{d.description}</DialogDescription>
          </DialogHeader>

          {choice !== "update" && (
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-name`}>{d.unitName}</Label>
              <Input ref={nameRef} id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}

          <fieldset className="grid min-w-0 gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-muted-foreground">{d.where}</legend>
            <RadioGroup value={choice} onValueChange={(v) => setChoice(v as Choice)} className="gap-2">
              {origin && option("update", d.update(origin.meubleName, origin.projectName), <p className="pl-7 text-xs text-muted-foreground">{d.updateNote}</p>)}
              {openProject && option("open", d.addOpen(openProject.name))}
              {others.length > 0 && option("other", d.addOther, (
                <Command className="ml-7 h-auto max-h-56 w-auto rounded-md border bg-card" label={d.search}>
                  <CommandInput placeholder={d.search} />
                  <CommandList className="max-h-40">
                    <CommandEmpty>{d.noProject}</CommandEmpty>
                    {others.map((p) => (
                      <CommandItem key={p.id} value={`${p.name} ${p.customer} ${p.id}`} onSelect={() => setOther(p.id)}
                        className={cn(other === p.id && "bg-primary-soft text-primary-ink data-[selected=true]:bg-primary-soft")}>
                        <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        {p.customer && <span className="truncate text-xs text-muted-foreground">{p.customer}</span>}
                        {other === p.id && <Check className="text-primary" />}
                      </CommandItem>
                    ))}
                  </CommandList>
                </Command>
              ))}
              {option("new", d.newProject, (
                <div className="grid grid-cols-2 gap-3 pl-7">
                  <div className="grid gap-1.5">
                    <Label htmlFor={`${id}-project`}>{d.projectName}</Label>
                    <Input id={`${id}-project`} value={project.name} aria-invalid={!!taken || undefined} aria-describedby={taken ? `${id}-taken` : undefined} onChange={(e) => setProject({ ...project, name: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor={`${id}-customer`}>{d.customer}</Label>
                    <Input id={`${id}-customer`} value={project.customer} onChange={(e) => setProject({ ...project, customer: e.target.value })} />
                  </div>
                  {taken && <div className="col-span-2"><NameTaken id={`${id}-taken`} action={t.projects.addToTaken}
                    onOpen={() => { setOther(taken.id); setChoice(taken.id === openProject?.id ? "open" : "other"); }} /></div>}
                </div>
              ))}
            </RadioGroup>
          </fieldset>

          {rules.length > 0 && (
            <fieldset className="grid min-w-0 gap-1.5">
              <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                {d.rules}
                <InfoTip label={d.rules}>{d.rulesHint}</InfoTip>
              </legend>
              {rules.map((r) => (
                <div key={r.n} className="flex items-start gap-2.5">
                  <Checkbox id={`${id}-rule-${r.n}`} checked={keep.has(r.n)} className="mt-0.5"
                    onCheckedChange={(v) => setKeep((k) => { const next = new Set(k); if (v === true) next.add(r.n); else next.delete(r.n); return next; })} />
                  <Label htmlFor={`${id}-rule-${r.n}`} className="cursor-pointer text-sm font-normal leading-snug text-foreground">{r.text}</Label>
                </div>
              ))}
            </fieldset>
          )}

          {choice === "other" && !other && <p className="text-xs text-muted-foreground">{d.chooseProject}</p>}
          {error && <p className="text-xs font-medium break-words text-foreground" role="alert">{d.failed(error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{d.cancel}</Button>
            <Button type="submit" disabled={!ready || busy}>{d.confirm[choice === "update" ? "update" : choice === "new" ? "new" : "add"]}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
