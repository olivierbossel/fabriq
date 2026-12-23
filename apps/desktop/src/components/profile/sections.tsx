import { CORNER_METHODS, DEFAULT_MAX_RECUTS, DIMENSION_SYSTEMS, dimensionStandard, FITTING_KEYS, isQrIban, isValidIban, MachiningSchema, normalizeIban } from "@timbr/engine";
import { Library, Plus, Ruler } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { MACHINING_UI, PRICING_UI } from "../../lib/features";
import { limitText, PRIORITIES, RECUT_LIMITS } from "../../lib/cutting";
import { platform } from "../../lib/platform";
import {
  setConditions, updateContact, updateDocuments, updatePayment, type ConditionLanguage,
  addChannel, addHingeRow, addItem, addMarket, duplicateItem, duplicateMarket, issuesUnder, itemReferences, projectsUsingBoard, removeChannel,
  removeHingeRow, removeItem, setDimensionSystem, applyDimensionSystem, removeMarket, renameChannel, setChannel, updateConstruction, updateGroup, updateHingeRow, updateItem, updateMarket,
  updateNesting, updatePricing, type ItemList, type Profile,
  parseDistances, updateMachining, updateMachiningRoot, type MachiningGroup,
} from "../../lib/profile-edit";
import { changePathText } from "../../lib/profile-labels";
import { Chip } from "../Chip";
import { InfoTip } from "../InfoTip";
import { Segmented, type Choice } from "../Field";
import { boardChoices, kindChoices, useEditing } from "./editing";
import { ColorField, FieldGrid, Flag, Group, LongText, Num, Pick, Text } from "./fields";
import { BoardFinish } from "../textures/BoardFinish";
import { TextField } from "../Field";
import { ItemTable, ListAction, RowActions } from "./ItemTable";
import type { CornerMethod, DimensionSystem } from "@timbr/engine";
import { CatalogDialog } from "../hardware/CatalogDialog";
import { GenericPanelsDialog } from "../GenericPanelsDialog";
import { withGenericPanels } from "../../lib/generic-panels";
import { EdgingRules } from "./EdgingRules";
import { Thicknesses } from "./Thicknesses";

const MACHINE_KINDS = ["panel_saw", "edge_bander", "cnc", "drill", "assembly", "other"] as const;
const BOARD_KINDS = ["chipboard", "mdf", "plywood", "hdf", "solid", "glass", "other"] as const;
const HARDWARE_KINDS = ["hinge", "slide", "shelf_pin", "foot", "handle", "connector", "other"] as const;

/** Why an item cannot be removed: the construction settings that use it, named in the interface language. */
function useBlocked() {
  const { t } = useI18n();
  const { profile } = useEditing();
  return (list: ItemList, index: number) => {
    const refs = itemReferences(profile, list, index);
    return refs.length ? t.profileEditor.usedBy(refs.map((r) => changePathText(t, r.split("."))).join(", ")) : null;
  };
}

/** Selection in a master–detail list, kept inside the list. */
function useSelection(length: number) {
  const [selected, setSelected] = useState(0);
  return [Math.max(0, Math.min(selected, length - 1)), setSelected] as const;
}

const count = (issues: ReturnType<typeof useEditing>["issues"], prefix: string) => issuesUnder(issues, prefix).length;

/* Workshop -------------------------------------------------------------------------------------- */

export function WorkshopSection({ info }: { info: ReactNode }) {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const [language, setLanguage] = useState<ConditionLanguage>("en");
  const contact = profile.contact ?? {};
  const payment = profile.payment ?? {};
  const documents = profile.documents ?? {};
  const c = (key: keyof typeof contact) => (
    <Text key={key} path={`contact.${key}`} optional value={contact[key]} onChange={(v) => edit((p) => updateContact(p, { [key]: v }))} />
  );
  const iban = payment.iban ? normalizeIban(payment.iban) : "";
  const accountHint = !iban ? pe.paymentHint.none : !isValidIban(iban) ? null : isQrIban(iban) ? pe.paymentHint.qrIban
    : /^(CH|LI)/.test(iban) ? pe.paymentHint.iban : pe.paymentHint.foreign;
  return (
    <div className="grid gap-8">
      <FieldGrid min="14rem">
        <Text path="id" value={profile.id} onChange={(v) => edit((p) => ({ ...p, id: v ?? "" }))} />
        <Text path="name" label={pe.field.workshopName} value={profile.name} onChange={(v) => edit((p) => ({ ...p, name: v ?? "" }))} />
      </FieldGrid>

      <Group title={pe.groups.contact} hint={PRICING_UI ? pe.workshopHint : undefined}>
        <div className="grid gap-x-4 gap-y-4 @[34rem]:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          {c("street")}
          {c("buildingNumber")}
        </div>
        <div className="grid gap-x-4 gap-y-4 @[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
          {c("postalCode")}
          {c("town")}
          <Text path="contact.country" optional placeholder="CH" value={contact.country}
            onChange={(v) => edit((p) => updateContact(p, { country: v === undefined ? undefined : v.trim().toUpperCase() }))} />
        </div>
        <FieldGrid min="13rem">
          {c("phone")}
          {c("email")}
          {c("website")}
          {c("vatNumber")}
        </FieldGrid>
      </Group>

      {/* Payment and documents only serve the quote document: hidden while pricing is out of the interface. */}
      {PRICING_UI && <Group title={pe.groups.payment} hint={accountHint ?? undefined}>
        <FieldGrid min="14rem">
          <Text path="payment.iban" optional value={payment.iban} placeholder="CH00 0000 0000 0000 0000 0"
            onChange={(v) => edit((p) => updatePayment(p, { iban: v }))} />
          <Pick path="payment.reference" value={payment.reference ?? "creditor"} choices={kindChoices(pe.referenceKind, ["creditor", "none"])}
            onChange={(v) => edit((p) => updatePayment(p, { reference: v as "creditor" | "none" }))} />
        </FieldGrid>
      </Group>}

      {PRICING_UI && <Group title={pe.groups.documents}>
        <FieldGrid min="14rem">
          <Num path="documents.quoteValidityDays" integer decimals={0} value={documents.quoteValidityDays ?? 30}
            onChange={(v) => edit((p) => updateDocuments(p, { quoteValidityDays: v as number }))} />
          <Flag path="documents.qrBill" value={documents.qrBill ?? true} hint={pe.qrBillHint}
            onChange={(v) => edit((p) => updateDocuments(p, { qrBill: v }))} />
        </FieldGrid>
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">{pe.field.conditions}<InfoTip label={pe.field.conditions}>{pe.conditionsHint}</InfoTip></span>
            <Segmented label={pe.conditionsLanguage} value={language} onChange={setLanguage}
              options={(["en", "fr", "de", "it"] as const).map((l) => ({ value: l, label: l.toUpperCase(), title: LANGUAGE_NAMES[l] }))} />
          </div>
          <LongText key={language} path={`documents.conditions.${language}`} label={`${pe.field.conditions} · ${LANGUAGE_NAMES[language]}`} hideLabel
            value={documents.conditions?.[language]} onChange={(v) => edit((p) => setConditions(p, language, v))} />
        </div>
      </Group>}
      {info}
    </div>
  );
}

/** Each document language in its own name. */
const LANGUAGE_NAMES: Record<ConditionLanguage, string> = { en: "English", fr: "Français", de: "Deutsch", it: "Italiano" };

/* Machines -------------------------------------------------------------------------------------- */

export function MachinesSection() {
  const { t, intl } = useI18n();
  const num = numIn(intl);
  const pe = t.profileEditor;
  const { profile, issues, edit, currency } = useEditing();
  const rows = profile.machines;
  const [sel, setSel] = useSelection(rows.length);
  const m = rows[sel];
  const at = `machines.${sel}`;
  const up = (patch: Parameters<typeof updateItem<"machines">>[3]) => edit((p) => updateItem(p, "machines", sel, patch));
  return (
    <ItemTable label={pe.section.machines} rows={rows} selected={sel} onSelect={setSel} codeOf={(r) => r.id}
      problemsOf={(i) => count(issues, `machines.${i}`)}
      onAdd={() => { edit((p) => addItem(p, "machines")); setSel(rows.length); }}
      onDuplicate={() => { edit((p) => duplicateItem(p, "machines", sel)); setSel(sel + 1); }}
      onRemove={() => edit((p) => removeItem(p, "machines", sel))} removeBlocked={null}
      columns={[
        { head: pe.field.id, cell: (r) => <span className="truncate font-medium">{r.id}</span> },
        { head: pe.field.name, cell: (r) => <span className="line-clamp-1">{r.name}</span>, wide: true },
        { head: pe.field.kind, cell: (r) => pe.machineKind[r.kind] ?? r.kind },
        ...(PRICING_UI ? [{ head: pe.unit.perHour(currency), cell: (r: typeof m) => num(r!.hourlyRate), numeric: true }] : []),
      ]}
      detail={m && (
        <div className="grid gap-5 rounded-xl bg-muted/60 p-5">
          <FieldGrid>
            <Text path={`${at}.id`} value={m.id} onChange={(v) => up({ id: v ?? "" })} />
            <Text path={`${at}.name`} value={m.name} onChange={(v) => up({ name: v ?? "" })} />
            <Pick path={`${at}.kind`} value={m.kind} choices={kindChoices(pe.machineKind, MACHINE_KINDS)} onChange={(v) => up({ kind: v as typeof m.kind })} />
            {PRICING_UI && <Num path={`${at}.hourlyRate`} value={m.hourlyRate} onChange={(v) => up({ hourlyRate: v as number })} />}
          </FieldGrid>
          <Group title={pe.times} hint={pe.kindHint[m.kind]}>
            <FieldGrid>
              <Num path={`${at}.perPartMin`} decimals={3} value={m.perPartMin} onChange={(v) => up({ perPartMin: v as number })} />
              <Num path={`${at}.perMeterMin`} decimals={3} value={m.perMeterMin} onChange={(v) => up({ perMeterMin: v as number })} />
              <Num path={`${at}.perOperationMin`} decimals={3} value={m.perOperationMin} onChange={(v) => up({ perOperationMin: v as number })} />
            </FieldGrid>
          </Group>
          {MACHINING_UI && (m.kind === "cnc" || m.kind === "drill" || m.exportFormat !== undefined) && (
            <Group title={t.machining.fields.exportFormat} hint={t.machining.menu.note}>
              <FieldGrid min="13rem">
                <Pick path={`${at}.exportFormat`} value={m.exportFormat ?? ""}
                  choices={kindChoices(t.machining.profile.exportFormat, ["", "mpr", "cix", "dxf"]).map((c) => (c.value === "" ? { ...c, label: t.machining.profile.exportFormat.none! } : c))}
                  onChange={(v) => up({ exportFormat: (v || undefined) as typeof m.exportFormat })} />
              </FieldGrid>
            </Group>
          )}
          {m.kind === "panel_saw" && (
            <Group title={pe.field.kerf} hint={pe.field.kerfHint}>
              <FieldGrid>
                <Num path={`${at}.kerf`} optional decimals={1} value={m.kerf} onChange={(v) => up({ kerf: v })} />
              </FieldGrid>
            </Group>
          )}
          {m.kind === "panel_saw" && (
            <Group title={t.cutting.plan} hint={t.cutting.planHint}>
              <FieldGrid min="13rem">
                <Pick path={`${at}.maxRecuts`} value={String(m.maxRecuts ?? DEFAULT_MAX_RECUTS)}
                  choices={RECUT_LIMITS.map((v) => ({ value: String(v), label: limitText(t, v) }))}
                  onChange={(v) => up({ maxRecuts: RECUT_LIMITS.find((x) => String(x) === v) })} />
                <Pick path={`${at}.cutPriority`} value={m.cutPriority ?? "waste"}
                  choices={PRIORITIES.map((v) => ({ value: v, label: t.cutting.priorities[v] }))}
                  onChange={(v) => up({ cutPriority: PRIORITIES.find((x) => x === v) })} />
              </FieldGrid>
            </Group>
          )}
          <Group title={pe.limits}>
            <FieldGrid>
              {(["maxPartLength", "maxPartWidth", "minPartLength", "minPartWidth"] as const).map((k) => (
                <Num key={k} path={`${at}.${k}`} optional decimals={1} value={m[k]} onChange={(v) => up({ [k]: v })} />
              ))}
            </FieldGrid>
          </Group>
        </div>
      )} />
  );
}

/** A number in a table cell, in the interface language, without grouping (like lengths everywhere in timbr). */
const numIn = (intl: string) => (v: unknown, digits = 2) =>
  typeof v === "number" && !Number.isNaN(v) ? new Intl.NumberFormat(intl, { maximumFractionDigits: digits, useGrouping: false }).format(v) : "—";

/* Boards ---------------------------------------------------------------------------------------- */

export function BoardsSection() {
  const { t, intl } = useI18n();
  const num = numIn(intl);
  const pe = t.profileEditor;
  const { profile, issues, edit, currency, readOnly } = useEditing();
  const blocked = useBlocked();
  const rows = profile.boards;
  const [sel, setSel] = useSelection(rows.length);
  const [confirm, setConfirm] = useState<{ index: number; names: string[] } | null>(null);
  const [generic, setGeneric] = useState(false);
  const b = rows[sel];
  const at = `boards.${sel}`;
  const up = (patch: Parameters<typeof updateItem<"boards">>[3]) => edit((p) => updateItem(p, "boards", sel, patch));

  const remove = async () => {
    const id = rows[sel]?.id;
    if (id === undefined) return;
    let names: string[] = [];
    try {
      const list = await platform.projects.list();
      const projects = (await Promise.all(list.map((x) => platform.projects.get(x.id)))).filter((x) => x !== null);
      names = projectsUsingBoard(projects, id);
    } catch {
      /* projects unavailable: remove without the list */
    }
    if (names.length) setConfirm({ index: sel, names });
    else edit((p) => removeItem(p, "boards", sel));
  };

  return (
    <>
      {generic && (
        <GenericPanelsDialog own={new Set(rows.map((r) => r.id))} onClose={() => setGeneric(false)}
          onAdd={(ids) => { edit((p) => withGenericPanels(p, t.panels.types, ids)); setSel(rows.length); }} />
      )}
      <ItemTable label={pe.section.boards} actions={<ListAction icon={<Library />} label={t.panels.add} onClick={() => setGeneric(true)} />} rows={rows} selected={sel} onSelect={setSel} codeOf={(r) => r.id}
        problemsOf={(i) => count(issues, `boards.${i}`)}
        onAdd={() => { edit((p) => addItem(p, "boards")); setSel(rows.length); }}
        onDuplicate={() => { edit((p) => duplicateItem(p, "boards", sel)); setSel(sel + 1); }}
        onRemove={() => void remove()} removeBlocked={blocked("boards", sel)}
        columns={[
          { head: pe.field.id, cell: (r) => <><Chip color={r.color} textureId={r.finish?.textureId} /><span className="truncate font-medium">{r.id}</span></> },
          { head: pe.field.name, cell: (r) => <span className="line-clamp-1">{r.name}</span>, wide: true },
          { head: pe.field.thickness, cell: (r) => num(r.thickness, 1), numeric: true },
          { head: pe.field.sheetLength, cell: (r) => `${num(r.sheetLength, 0)} × ${num(r.sheetWidth, 0)}`, numeric: true, wide: true },
          ...(PRICING_UI ? [{ head: pe.unit.perSheet(currency), cell: (r: typeof b) => num(r!.sheetPrice), numeric: true }] : []),
          { head: pe.field.wasteFactor, cell: (r) => (typeof r.wasteFactor === "number" ? `${num(r.wasteFactor * 100, 1)}\u00a0%` : "—"), numeric: true },
        ]}
        detail={b && (
          <div className="grid gap-5 rounded-xl bg-muted/60 p-5">
            <FieldGrid>
              <Text path={`${at}.id`} value={b.id} onChange={(v) => up({ id: v ?? "" })} />
              <Text path={`${at}.name`} value={b.name} onChange={(v) => up({ name: v ?? "" })} />
              <Pick path={`${at}.kind`} value={b.kind} choices={kindChoices(pe.boardKind, BOARD_KINDS)} onChange={(v) => up({ kind: v as typeof b.kind })} />
              <Text path={`${at}.supplierRef`} optional value={b.supplierRef} onChange={(v) => up({ supplierRef: v })} />
              <ColorField path={`${at}.color`} value={b.color} onChange={(v) => up({ color: v })} />
            </FieldGrid>
            {b.kind !== "glass" && <BoardFinish boardName={b.name || b.id} boardColor={b.color} value={b.finish} readOnly={readOnly} onChange={(f) => up({ finish: f })} />}
            <FieldGrid>
              <Num path={`${at}.thickness`} decimals={1} value={b.thickness} onChange={(v) => up({ thickness: v as number })} />
              <Num path={`${at}.sheetLength`} decimals={1} value={b.sheetLength} onChange={(v) => up({ sheetLength: v as number })} />
              <Num path={`${at}.sheetWidth`} decimals={1} value={b.sheetWidth} onChange={(v) => up({ sheetWidth: v as number })} />
              <Num path={`${at}.sheetTrim`} decimals={1} value={b.sheetTrim ?? 10} onChange={(v) => up({ sheetTrim: v as number })} />
              {PRICING_UI && <Num path={`${at}.sheetPrice`} value={b.sheetPrice} onChange={(v) => up({ sheetPrice: v as number })} />}
              <Num path={`${at}.wasteFactor`} value={b.wasteFactor ?? 0.15} onChange={(v) => up({ wasteFactor: v as number })} />
              <Num path={`${at}.densityKgM3`} decimals={0} value={b.densityKgM3 ?? 650} onChange={(v) => up({ densityKgM3: v as number })} />
            </FieldGrid>
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <Flag path={`${at}.grain`} value={b.grain} hint={pe.field.grainHint} onChange={(v) => up({ grain: v })} />
              {PRICING_UI && <Flag path={`${at}.chargeFullSheets`} value={b.chargeFullSheets} hint={pe.field.chargeFullSheetsHint} onChange={(v) => up({ chargeFullSheets: v })} />}
            </div>
          </div>
        )} />
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pe.removeBoardTitle}</AlertDialogTitle>
            <AlertDialogDescription>{pe.removeBoardHint(confirm?.names.join(", ") ?? "")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{pe.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => {
              if (confirm) edit((p) => removeItem(p, "boards", confirm.index));
              setConfirm(null);
            }}>{pe.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* Edge bands (inline rows) ---------------------------------------------------------------------- */

/** A table whose rows are edited in place: column heads name the fields, which keep their labels for screen readers. */
function InlineTable({ label, heads, children, onAdd, addLabel, footer }: {
  label: string;
  heads: Array<{ text: string; numeric?: boolean; className?: string }>;
  children: ReactNode;
  onAdd?: () => void;
  addLabel?: string;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const { readOnly } = useEditing();
  return (
    <div className="-mx-3 overflow-x-auto">
      {!readOnly && onAdd && (
        <div className="flex items-center gap-1 px-1 pb-1.5">
          <ListAction icon={<Plus />} label={addLabel ?? t.profileEditor.add} onClick={onAdd} />
          {footer}
        </div>
      )}
      <table className="w-full border-collapse" aria-label={label}>
        <thead>
          <tr className="border-b border-border-soft text-left text-xs text-muted-foreground">
            {heads.map((h, k) => (
              <th key={k} scope="col" className={cn("px-1.5 py-2 font-medium first:pl-3 last:pr-3", h.numeric && "text-right", h.className)}>{h.text}</th>
            ))}
            {!readOnly && <th scope="col" className="w-16"><span className="sr-only">{t.projects.actions}</span></th>}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const cell = "px-1.5 py-1.5 align-top first:pl-3 last:pr-3";

export function EdgeBandsSection() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const blocked = useBlocked();
  return (
    <InlineTable label={pe.section.edgeBands} onAdd={() => edit((p) => addItem(p, "edgeBands"))}
      heads={[
        { text: pe.field.id, className: "w-40" }, { text: pe.field.name, className: "min-w-32" },
        { text: pe.field.thickness, numeric: true, className: "w-28" },
        ...(PRICING_UI ? [{ text: pe.field.pricePerMeter, numeric: true, className: "w-36" }] : []),
      ]}>
      {profile.edgeBands.map((e, i) => {
        const at = `edgeBands.${i}`;
        const up = (patch: Parameters<typeof updateItem<"edgeBands">>[3]) => edit((p) => updateItem(p, "edgeBands", i, patch));
        return (
          <tr key={i} className="border-t border-border-soft">
            <td className={cell}><Text hideLabel path={`${at}.id`} value={e.id} onChange={(v) => up({ id: v ?? "" })} /></td>
            <td className={cell}><Text hideLabel path={`${at}.name`} value={e.name} onChange={(v) => up({ name: v ?? "" })} /></td>
            <td className={cell}><Num hideLabel path={`${at}.thickness`} decimals={1} value={e.thickness} onChange={(v) => up({ thickness: v as number })} /></td>
            {PRICING_UI && <td className={cell}><Num hideLabel path={`${at}.pricePerMeter`} decimals={3} value={e.pricePerMeter} onChange={(v) => up({ pricePerMeter: v as number })} /></td>}
            <td className={cn(cell, "pt-1.5")}>
              <RowActions code={e.id} onDuplicate={() => edit((p) => duplicateItem(p, "edgeBands", i))} onRemove={() => edit((p) => removeItem(p, "edgeBands", i))}
                removeBlocked={blocked("edgeBands", i)} />
            </td>
          </tr>
        );
      })}
    </InlineTable>
  );
}

/* Hardware -------------------------------------------------------------------------------------- */

export function HardwareSection() {
  const { t, intl } = useI18n();
  const num = numIn(intl);
  const pe = t.profileEditor;
  const { profile, issues, edit, currency } = useEditing();
  const blocked = useBlocked();
  const rows = profile.hardware;
  const [sel, setSel] = useSelection(rows.length);
  const h = rows[sel];
  const at = `hardware.${sel}`;
  const up = (patch: Parameters<typeof updateItem<"hardware">>[3]) => edit((p) => updateItem(p, "hardware", sel, patch));
  const [catalog, setCatalog] = useState(false);
  return (
    <>
    {catalog && (
      <CatalogDialog own={new Set(rows.map((r) => r.id))} onClose={() => setCatalog(false)}
        onAdd={(item) => { edit((p) => ({ ...p, hardware: [...p.hardware, structuredClone(item)] })); setSel(rows.length); }} />
    )}
    <ItemTable label={pe.section.hardware} actions={<ListAction icon={<Library />} label={t.hw.catalog.add} onClick={() => setCatalog(true)} />} rows={rows} selected={sel} onSelect={setSel} codeOf={(r) => r.id}
      problemsOf={(i) => count(issues, `hardware.${i}`)}
      onAdd={() => { edit((p) => addItem(p, "hardware")); setSel(rows.length); }}
      onDuplicate={() => { edit((p) => duplicateItem(p, "hardware", sel)); setSel(sel + 1); }}
      onRemove={() => edit((p) => removeItem(p, "hardware", sel))} removeBlocked={blocked("hardware", sel)}
      columns={[
        { head: pe.field.id, cell: (r) => <span className="truncate font-medium">{r.id}</span> },
        { head: pe.field.name, cell: (r) => <span className="line-clamp-1">{r.name}</span>, wide: true },
        { head: pe.field.kind, cell: (r) => pe.hardwareKind[r.kind] ?? r.kind },
        ...(PRICING_UI ? [{ head: currency, cell: (r: typeof h) => num(r!.unitPrice), numeric: true }] : []),
        { head: pe.unit.min, cell: (r) => num(r.mountMin ?? 0), numeric: true },
      ]}
      detail={h && (
        <div className="grid gap-5 rounded-xl bg-muted/60 p-5">
          <FieldGrid>
            <Text path={`${at}.id`} value={h.id} onChange={(v) => up({ id: v ?? "" })} />
            <Text path={`${at}.name`} value={h.name} onChange={(v) => up({ name: v ?? "" })} />
            <Pick path={`${at}.kind`} value={h.kind} choices={kindChoices(pe.hardwareKind, HARDWARE_KINDS)} onChange={(v) => up({ kind: v as typeof h.kind })} />
            <Text path={`${at}.supplierRef`} optional value={h.supplierRef} onChange={(v) => up({ supplierRef: v })} />
          </FieldGrid>
          <FieldGrid>
            {PRICING_UI && <Num path={`${at}.unitPrice`} decimals={3} value={h.unitPrice} onChange={(v) => up({ unitPrice: v as number })} />}
            <Num path={`${at}.mountMin`} decimals={2} value={h.mountMin ?? 0} onChange={(v) => up({ mountMin: v as number })} />
            {(h.kind === "slide" || h.slideLength !== undefined) && (
              <Num path={`${at}.slideLength`} optional decimals={1} value={h.slideLength} onChange={(v) => up({ slideLength: v })} />
            )}
            {(h.kind === "handle" || h.holeSpacing !== undefined) && (
              <Num path={`${at}.holeSpacing`} optional decimals={1} value={h.holeSpacing} onChange={(v) => up({ holeSpacing: v })} />
            )}
          </FieldGrid>
          <FieldGrid>
            <Text path={`${at}.brand`} optional label={t.hw.item.brand} value={h.brand} onChange={(v) => up({ brand: v })} />
            <Text path={`${at}.series`} optional label={t.hw.item.series} value={h.series} onChange={(v) => up({ series: v })} />
            {(h.kind === "hinge" || h.angle !== undefined) && (
              <Num path={`${at}.angle`} optional integer unit="°" label={t.hw.item.angle} value={h.angle} onChange={(v) => up({ angle: v })} />
            )}
            {(h.kind === "slide" || h.maxLoadKg !== undefined) && (
              <Num path={`${at}.maxLoadKg`} optional decimals={0} unit="kg" label={t.hw.item.load} value={h.maxLoadKg} onChange={(v) => up({ maxLoadKg: v })} />
            )}
            {(h.kind === "other" || h.liftType !== undefined) && (
              <Pick path={`${at}.liftType`} label={t.hw.item.liftType} value={h.liftType ?? ""}
                choices={[{ value: "", label: pe.none }, ...(["stay", "bifold", "parallel", "up_over"] as const).map((k) => ({ value: k, label: t.hw.spec.lift[k] }))]}
                onChange={(v) => up({ liftType: (v || undefined) as typeof h.liftType })} />
            )}
            {(h.kind === "hinge" || h.kind === "slide" || h.kind === "other" || h.softClose !== undefined) && (
              <Pick path={`${at}.softClose`} label={t.hw.item.softClose} value={h.softClose ? "yes" : ""}
                choices={[{ value: "", label: t.hw.item.no }, { value: "yes", label: t.hw.item.yes }]}
                onChange={(v) => up({ softClose: v === "yes" ? true : undefined })} />
            )}
          </FieldGrid>
          {(h.kind === "slide" || h.mountHoles !== undefined || h.mountHeight !== undefined) && (
            <Group title={t.machining.fields.machining}>
              <FieldGrid min="13rem">
                <DistanceList path={`${at}.mountHoles`} value={h.mountHoles} onChange={(v) => up({ mountHoles: v })} />
                <Num path={`${at}.mountHeight`} optional decimals={1} value={h.mountHeight} onChange={(v) => up({ mountHeight: v })} />
              </FieldGrid>
            </Group>
          )}
        </div>
      )} />
    </>
  );
}

/** Distances typed as a list ("37, 165, 261"); the text is kept while it is typed, the numbers go to the profile. */
function DistanceList({ path, value, onChange }: { path: string; value: number[] | undefined; onChange: (v: number[] | undefined) => void }) {
  const { t } = useI18n();
  const { issues } = useEditing();
  const shown = (v: number[] | undefined) => (v ?? []).map((x) => (Number.isNaN(x) ? "?" : new Intl.NumberFormat("en", { useGrouping: false, maximumFractionDigits: 2 }).format(x))).join(", ");
  const [text, setText] = useState(() => shown(value));
  useEffect(() => {
    // Follow changes made elsewhere (undo, another item), not the ones typed here.
    if (JSON.stringify(parseDistances(text) ?? null) !== JSON.stringify(value ?? null)) setText(shown(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const problem = issues.find((i) => i.path === path || i.path.startsWith(`${path}.`));
  return (
    <TextField label={t.profileEditor.field.mountHoles ?? "mountHoles"} value={text} placeholder={t.profileEditor.optional} tip={t.machining.profile.mountHolesHint}
      error={problem ? t.profileEditor.issue.invalid_value : undefined}
      onChange={(v) => { setText(v); onChange(parseDistances(v)); }} />
  );
}

/* Construction ---------------------------------------------------------------------------------- */

export function ConstructionSection() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const c = profile.construction;
  const boards = boardChoices(profile.boards);
  const edges: Choice[] = profile.edgeBands.map((e) => ({ value: e.id, label: `${e.id} · ${e.name}` }));
  const hw = (kind: string, optional = false): Choice[] => [
    ...(optional ? [{ value: "", label: pe.none }] : []),
    ...profile.hardware.filter((h) => h.kind === kind).map((h) => ({ value: h.id, label: `${h.id} · ${h.name}` })),
  ];
  const set = (patch: Parameters<typeof updateConstruction>[1]) => edit((p) => updateConstruction(p, patch));
  const ref = (key: "carcassBoardId" | "frontBoardId" | "backBoardId" | "drawerBoxBoardId" | "drawerBottomBoardId") => (
    <Pick key={key} path={`construction.${key}`} value={c[key]} choices={boards} onChange={(v) => set({ [key]: v })} />
  );
  const back = c.back;
  const base = c.base;
  const system = profile.dimensionSystem;
  const std = system ? dimensionStandard(system) : null;
  const applied = std !== null && base.type === std.base.kind && (base.height ?? 80) === std.base.height && (c.doorGap ?? 3) === std.joints.door;
  return (
    <div className="grid gap-8">
      <Group title={pe.groups.grid} hint={pe.gridHint}>
        <FieldGrid min="13rem">
          <Pick path="dimensionSystem" value={system ?? ""}
            choices={[{ value: "", label: pe.none }, ...DIMENSION_SYSTEMS.map((s) => ({ value: s, label: pe.dimensionSystems[s] ?? s }))]}
            onChange={(v) => edit((p) => setDimensionSystem(p, (v || undefined) as DimensionSystem | undefined))} />
        </FieldGrid>
        {system && std && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{pe.gridSummary(std.widths.main, std.base.kind === "feet" ? pe.baseType.feet ?? "" : pe.baseType.plinth ?? "", std.base.height, std.joints.door, std.heightStep)}</span>
            {!applied && <ListAction icon={<Ruler />} label={pe.gridApply} onClick={() => edit((p) => applyDimensionSystem(p, system))} />}
          </div>
        )}
      </Group>
      <Group title={pe.groups.materials}>
        <FieldGrid min="13rem">
          {ref("carcassBoardId")}
          {ref("frontBoardId")}
          {ref("backBoardId")}
          {ref("drawerBoxBoardId")}
          {ref("drawerBottomBoardId")}
          <Pick path="construction.carcassEdgeId" value={c.carcassEdgeId} choices={edges} onChange={(v) => set({ carcassEdgeId: v })} />
          <Pick path="construction.frontEdgeId" value={c.frontEdgeId} choices={edges} onChange={(v) => set({ frontEdgeId: v })} />
        </FieldGrid>
      </Group>
      <Thicknesses />
      <EdgingRules />
      <div className="grid gap-6 @[40rem]/section:grid-cols-2">
        <Group title={pe.groups.back}>
          <FieldGrid>
            <Pick path="construction.back.type" value={back.type} choices={kindChoices(pe.backType, ["inset", "overlay", "none"])}
              onChange={(v) => edit((p) => updateGroup(p, "back", { type: v as typeof back.type }))} />
            {back.type === "inset" && (
              <>
                <Num path="construction.back.grooveDepth" decimals={1} value={back.grooveDepth ?? 8} onChange={(v) => edit((p) => updateGroup(p, "back", { grooveDepth: v as number }))} />
                <Num path="construction.back.insetFromRear" decimals={1} value={back.insetFromRear ?? 10} onChange={(v) => edit((p) => updateGroup(p, "back", { insetFromRear: v as number }))} />
              </>
            )}
          </FieldGrid>
        </Group>
        <Group title={pe.groups.base}>
          <FieldGrid>
            <Pick path="construction.base.type" value={base.type} choices={kindChoices(pe.baseType, ["plinth", "feet", "none"])}
              onChange={(v) => edit((p) => updateGroup(p, "base", { type: v as typeof base.type }))} />
            {base.type === "plinth" && (
              <Pick path="construction.base.rearPlinth" value={base.rearPlinth ?? "feet"} choices={kindChoices(pe.rearPlinth, ["feet", "cabinet", "row"])}
                onChange={(v) => edit((p) => updateGroup(p, "base", { rearPlinth: v as "feet" | "cabinet" | "row" }))} />
            )}
            {base.type !== "none" && (
              <Num path="construction.base.height" decimals={1} value={base.height ?? 80} onChange={(v) => edit((p) => updateGroup(p, "base", { height: v as number }))} />
            )}
            {(base.type === "feet" || (base.type === "plinth" && (base.rearPlinth ?? "feet") === "feet") || c.footId !== undefined) && (
              <Pick path="construction.footId" value={c.footId ?? ""} choices={hw("foot", true)} onChange={(v) => set({ footId: v || undefined })} />
            )}
          </FieldGrid>
        </Group>
      </div>
      <Group title={t.corners.profile.title} hint={t.corners.profile.hint}>
        <FieldGrid min="13rem">
          <Pick path="construction.corners.method" label={t.corners.profile.method} value={c.corners?.method ?? "block"}
            choices={CORNER_METHODS.map((m) => ({ value: m, label: t.corners.methods[m] }))}
            onChange={(v) => edit((p) => updateGroup(p, "corners", { method: v as CornerMethod }))} />
          <Num path="construction.corners.kerfSpacing" label={t.corners.profile.kerfSpacing} decimals={1} value={c.corners?.kerfSpacing ?? 8}
            onChange={(v) => edit((p) => updateGroup(p, "corners", { kerfSpacing: v as number }))} />
          <Num path="construction.corners.kerfSkin" label={t.corners.profile.kerfSkin} decimals={1} value={c.corners?.kerfSkin ?? 2}
            onChange={(v) => edit((p) => updateGroup(p, "corners", { kerfSkin: v as number }))} />
          <Pick path="construction.corners.blockBoardId" label={t.corners.profile.block} value={c.corners?.blockBoardId ?? ""}
            choices={[{ value: "", label: t.corners.profile.blockSame }, ...boards]}
            onChange={(v) => edit((p) => updateGroup(p, "corners", { blockBoardId: v || undefined }))} />
        </FieldGrid>
      </Group>
      <Group title={pe.groups.doors}>
        <FieldGrid>
          <Num path="construction.doorGap" decimals={1} value={c.doorGap ?? 3} onChange={(v) => set({ doorGap: v as number })} />
          <Num path="construction.maxDoorWidth" decimals={1} value={c.maxDoorWidth ?? 600} onChange={(v) => set({ maxDoorWidth: v as number })} />
          <Num path="construction.maxShelfSpan" decimals={1} value={c.maxShelfSpan ?? 800} onChange={(v) => set({ maxShelfSpan: v as number })} />
          {(["widthClearance", "frontSetback", "holePitch"] as const).map((k) => (
            <Num key={k} path={`construction.adjustableShelf.${k}`} decimals={1} value={c.adjustableShelf[k]}
              onChange={(v) => edit((p) => updateGroup(p, "adjustableShelf", { [k]: v as number }))} />
          ))}
        </FieldGrid>
      </Group>
      <div className="grid gap-6 @[40rem]/section:grid-cols-2">
        <Group title={pe.groups.hinges}>
          <Pick path="construction.hingeId" value={c.hingeId} choices={hw("hinge")} onChange={(v) => set({ hingeId: v })} />
          <HingeTable />
          <FieldGrid min="11rem">
            <Num path="construction.hingeWidthExtra.over" decimals={1} label={t.hw.item.wideFrom} value={c.hingeWidthExtra?.over ?? 600}
              onChange={(v) => set({ hingeWidthExtra: { over: v as number, add: c.hingeWidthExtra?.add ?? 1 } })} />
            <Num path="construction.hingeWidthExtra.add" integer unit="" label={t.hw.item.wideAdd} value={c.hingeWidthExtra?.add ?? 1}
              onChange={(v) => set({ hingeWidthExtra: { over: c.hingeWidthExtra?.over ?? 600, add: v as number } })} />
          </FieldGrid>
        </Group>
        <Group title={pe.groups.hardware}>
          <FieldGrid min="11rem">
            <Pick path="construction.shelfPinId" value={c.shelfPinId} choices={hw("shelf_pin")} onChange={(v) => set({ shelfPinId: v })} />
            <Pick path="construction.connectorId" value={c.connectorId} choices={hw("connector")} onChange={(v) => set({ connectorId: v })} />
            <Num path="construction.connectorsPerJoint" integer value={c.connectorsPerJoint ?? 2} onChange={(v) => set({ connectorsPerJoint: v as number })} />
            <Pick path="construction.handleId" value={c.handleId ?? ""} choices={hw("handle", true)} onChange={(v) => set({ handleId: v || undefined })} />
          </FieldGrid>
        </Group>
      </div>
      <Group title={pe.groups.drawers}>
        <FieldGrid>
          {(["minFrontHeight", "boxWidthDeduction", "boxHeightDeduction", "rearClearance", "bottomOffset", "innerSpacer"] as const).map((k) => (
            <Num key={k} path={`construction.drawer.${k}`} decimals={1} value={c.drawer[k] ?? (k === "bottomOffset" ? 10 : k === "innerSpacer" ? 16 : undefined)} onChange={(v) => edit((p) => updateGroup(p, "drawer", { [k]: v as number }))} />
          ))}
        </FieldGrid>
      </Group>
      <Group title={pe.groups.fittings}>
        <FieldGrid min="11rem">
          <Pick path="construction.glassBoardId" value={c.glassBoardId ?? ""}
            choices={[{ value: "", label: pe.none }, ...boardChoices(profile.boards.filter((b) => b.kind === "glass"))]}
            onChange={(v) => set({ glassBoardId: v || undefined })} />
          {FITTING_KEYS.map((k) => (
            <Pick key={k} path={`construction.fittings.${k}`} value={c.fittings?.[k] ?? ""}
              choices={hw(k === "glassHinge" || k === "wideHinge" ? "hinge" : "other", true)}
              onChange={(v) => edit((p) => updateGroup(p, "fittings", { [k]: v || undefined }))} />
          ))}
        </FieldGrid>
      </Group>
    </div>
  );
}

function HingeTable() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const error = useEditing().issues.find((i) => i.path === "construction.hingeTable");
  const rows = profile.construction.hingeTable;
  return (
    <div className="grid gap-1">
      <InlineTable label={pe.field.hingeTable} onAdd={() => edit(addHingeRow)}
        heads={[{ text: pe.field.maxDoorHeight, numeric: true }, { text: pe.field.count, numeric: true, className: "w-24" }]}>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-border-soft">
            <td className={cell}><Num hideLabel decimals={1} label={`${pe.row(i + 1)} · ${pe.field.maxDoorHeight}`} path={`construction.hingeTable.${i}.maxDoorHeight`} value={r.maxDoorHeight}
              onChange={(v) => edit((p) => updateHingeRow(p, i, { maxDoorHeight: v as number }))} /></td>
            <td className={cell}><Num hideLabel unit="" integer label={`${pe.row(i + 1)} · ${pe.field.count}`} path={`construction.hingeTable.${i}.count`} value={r.count}
              onChange={(v) => edit((p) => updateHingeRow(p, i, { count: v as number }))} /></td>
            <td className={cn(cell, "pt-1.5")}><RowActions code={pe.row(i + 1)} onRemove={() => edit((p) => removeHingeRow(p, i))} /></td>
          </tr>
        ))}
      </InlineTable>
      {error && <span className="text-xs font-medium" role="alert">{pe.issue.hinge_table_empty}</span>}
    </div>
  );
}

/* Pricing --------------------------------------------------------------------------------------- */

export function PricingSection() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const pr = profile.pricing;
  return (
    <div className="grid gap-8">
      <FieldGrid min="12rem">
        <Text path="pricing.costCurrency" value={pr.costCurrency} onChange={(v) => edit((p) => updatePricing(p, { costCurrency: (v ?? "").toUpperCase() }))} />
        <Num path="pricing.perOrderFixed" value={pr.perOrderFixed ?? 0} onChange={(v) => edit((p) => updatePricing(p, { perOrderFixed: v as number }))} />
        <Num path="pricing.perCabinetFixed" value={pr.perCabinetFixed ?? 0} onChange={(v) => edit((p) => updatePricing(p, { perCabinetFixed: v as number }))} />
      </FieldGrid>
      <MaterialGroup />
      <Group title={pe.groups.channels}>
        <InlineTable label={pe.groups.channels} onAdd={() => edit(addChannel)}
          heads={[{ text: pe.field.channel }, { text: pe.field.coefficient, numeric: true, className: "w-36" }]}>
          {Object.entries(pr.channels).map(([name, k], i) => <ChannelRow key={i} name={name} coefficient={k} />)}
        </InlineTable>
      </Group>
    </div>
  );
}

/** How board material is costed: the area estimate or the sheets of the cutting plan, and the offcut settings. */
function MaterialGroup() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const n = profile.nesting ?? {};
  const mode = n.mode ?? "area";
  const set = (patch: Parameters<typeof updateNesting>[1]) => edit((p) => updateNesting(p, patch));
  return (
    <Group title={pe.groups.material} hint={pe.materialHint}>
      <div className="grid gap-1">
        <span className="text-xs font-medium text-muted-foreground">{pe.field.mode}</span>
        <Segmented label={pe.field.mode} value={mode} onChange={(v) => set({ mode: v })} className="justify-self-start"
          options={(["area", "optimised"] as const).map((v) => ({ value: v, label: pe.materialMode[v] ?? v }))} />
      </div>
      <FieldGrid min="11rem">
        <Num path="nesting.offcutCredit" value={n.offcutCredit ?? 0} onChange={(v) => set({ offcutCredit: v as number })} />
        <Num path="nesting.minOffcutLength" decimals={0} value={n.minOffcutLength ?? 600} onChange={(v) => set({ minOffcutLength: v as number })} />
        <Num path="nesting.minOffcutWidth" decimals={0} value={n.minOffcutWidth ?? 300} onChange={(v) => set({ minOffcutWidth: v as number })} />
      </FieldGrid>
    </Group>
  );
}

/** A channel's name is its key: a rename onto another channel's name is held back and explained. */
function ChannelRow({ name, coefficient }: { name: string; coefficient: number }) {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const [text, setText] = useState(name);
  const [current, setCurrent] = useState(name);
  if (current !== name) {
    setCurrent(name);
    setText(name);
  }
  const taken = text !== name && text in profile.pricing.channels;
  const path = `pricing.channels.${name}`;
  return (
    <tr className="border-t border-border-soft">
      <td className={cell}>
        <div className="grid gap-1">
          <Text hideLabel label={pe.field.channel} path={path} value={text} onChange={(v) => {
            const next = v ?? "";
            setText(next);
            if (!(next in profile.pricing.channels)) edit((p) => renameChannel(p, name, next));
          }} />
          {taken && <span className="text-xs font-medium" role="alert">{pe.channelTaken}</span>}
        </div>
      </td>
      <td className={cell}><Num hideLabel unit={pe.unit.times} label={`${pe.field.coefficient} · ${name}`} path={`${path}.coefficient`} decimals={3} value={coefficient}
        onChange={(v) => edit((p) => setChannel(p, name, v as number))} /></td>
      <td className={cn(cell, "pt-1.5")}><RowActions code={name} onRemove={() => edit((p) => removeChannel(p, name))} /></td>
    </tr>
  );
}

/* Markets (inline rows) ------------------------------------------------------------------------- */

export function MarketsSection() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { profile, edit } = useEditing();
  const markets = profile.pricing.markets;
  return (
    <InlineTable label={pe.section.markets} onAdd={() => edit(addMarket)}
      heads={[
        { text: pe.field.code, className: "w-[4.5rem]" }, { text: pe.field.name, className: "min-w-28" }, { text: pe.field.currency, className: "w-[4.5rem]" },
        { text: pe.field.fxShort, numeric: true, className: "w-20" }, { text: pe.field.vatRate, numeric: true, className: "w-20" },
        { text: pe.field.roundingShort, numeric: true, className: "w-20" },
      ]}>
      {markets.map((m, i) => {
        const at = `pricing.markets.${i}`;
        const up = (patch: Parameters<typeof updateMarket>[2]) => edit((p) => updateMarket(p, i, patch));
        return (
          <tr key={i} className="border-t border-border-soft">
            <td className={cell}><Text hideLabel path={`${at}.code`} value={m.code} onChange={(v) => up({ code: (v ?? "").toUpperCase() })} /></td>
            <td className={cell}><Text hideLabel path={`${at}.name`} value={m.name} onChange={(v) => up({ name: v ?? "" })} /></td>
            <td className={cell}><Text hideLabel path={`${at}.currency`} value={m.currency} onChange={(v) => up({ currency: (v ?? "").toUpperCase() })} /></td>
            <td className={cell}><Num hideLabel unit="" label={pe.field.fxFromCost} path={`${at}.fxFromCost`} decimals={4} value={m.fxFromCost ?? 1} onChange={(v) => up({ fxFromCost: v as number })} /></td>
            <td className={cell}><Num hideLabel path={`${at}.vatRate`} decimals={2} value={m.vatRate} onChange={(v) => up({ vatRate: v as number })} /></td>
            <td className={cell}><Num hideLabel unit="" label={pe.field.rounding} path={`${at}.rounding`} decimals={2} value={m.rounding ?? 0.01} onChange={(v) => up({ rounding: v as number })} /></td>
            <td className={cn(cell, "pt-1.5")}>
              <RowActions code={m.code} onDuplicate={() => edit((p) => duplicateMarket(p, i))} onRemove={() => edit((p) => removeMarket(p, i))}
                removeBlocked={markets.length <= 1 ? pe.lastMarket : null} />
            </td>
          </tr>
        );
      })}
    </InlineTable>
  );
}

export type { Profile };

/* Machining ------------------------------------------------------------------------------------- */

const MACHINING_DEFAULTS = MachiningSchema.parse({});

export function MachiningSection() {
  const { t } = useI18n();
  const mt = t.machining.profile;
  const { profile, edit } = useEditing();
  const m = profile.machining ?? {};
  /** The value shown: the profile's, else the default a profile without it is read with. */
  const val = <G extends MachiningGroup>(g: G, k: keyof (typeof MACHINING_DEFAULTS)[G]) =>
    ((m[g] as Record<string, unknown> | undefined)?.[k as string] ?? MACHINING_DEFAULTS[g][k]) as never;
  const num = <G extends Exclude<MachiningGroup, "dxfLayers">>(g: G, k: string, opts: { integer?: boolean; decimals?: number } = {}) => (
    <Num key={`${g}.${k}`} path={`machining.${g}.${k}`} integer={opts.integer} decimals={opts.decimals ?? 1} value={val(g, k as never)}
      onChange={(v) => edit((p) => updateMachining(p, g, { [k]: v } as never))} />
  );
  const layer = (k: keyof typeof MACHINING_DEFAULTS.dxfLayers) => (
    <Text key={k} path={`machining.dxfLayers.${k}`} value={val("dxfLayers", k)} onChange={(v) => edit((p) => updateMachining(p, "dxfLayers", { [k]: v ?? "" }))} />
  );
  return (
    <div className="grid gap-8">
      <p className="rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn-foreground">{t.machining.preview.note}</p>
      <div className="grid gap-6 @[40rem]/section:grid-cols-2">
        <Group title={mt.groups.shelfPins}>
          <FieldGrid>
            <Pick path="machining.shelfPins.layout" value={val("shelfPins", "layout")} choices={kindChoices(mt.layout, ["shelves", "rows"])}
              onChange={(v) => edit((p) => updateMachining(p, "shelfPins", { layout: v as "shelves" | "rows" }))} />
            {num("shelfPins", "diameter")}
            {num("shelfPins", "depth")}
            {num("shelfPins", "frontDistance")}
            {num("shelfPins", "rearDistance")}
            {val("shelfPins", "layout") === "rows" && num("shelfPins", "rowMargin")}
          </FieldGrid>
        </Group>
        <Group title={mt.groups.hinges}>
          <FieldGrid>
            {num("hinges", "cupDiameter")}
            {num("hinges", "cupDepth")}
            {num("hinges", "cupEdgeDistance")}
            {num("hinges", "endDistance")}
            {num("hinges", "plateHoles", { integer: true })}
            {num("hinges", "plateHoleSpacing")}
            {num("hinges", "plateFrontDistance")}
          </FieldGrid>
        </Group>
      </div>
      <Group title={mt.groups.connectors}>
        <FieldGrid>
          {(["edgeDistance", "camDiameter", "camDepth", "camDistance", "boltDiameter", "boltDepth", "edgeBoreDiameter", "edgeBoreDepth"] as const).map((k) => num("connectors", k))}
          {num("connectors", "dowels", { integer: true })}
          {(["dowelSpacing", "dowelDiameter", "dowelFaceDepth", "dowelEdgeDepth"] as const).map((k) => num("connectors", k))}
        </FieldGrid>
      </Group>
      <div className="grid gap-6 @[40rem]/section:grid-cols-2">
        <Group title={mt.groups.holes}>
          <FieldGrid>
            <Num path="machining.screwHoles.diameter" label={`${t.profileEditor.field.screwHoles} · ${t.profileEditor.field.diameter}`} decimals={1} value={val("screwHoles", "diameter")}
              onChange={(v) => edit((p) => updateMachining(p, "screwHoles", { diameter: v as number }))} />
            <Num path="machining.screwHoles.depth" label={`${t.profileEditor.field.screwHoles} · ${t.profileEditor.field.depth}`} decimals={1} value={val("screwHoles", "depth")}
              onChange={(v) => edit((p) => updateMachining(p, "screwHoles", { depth: v as number }))} />
            <Num path="machining.handles.diameter" label={`${t.profileEditor.field.handles} · ${t.profileEditor.field.diameter}`} decimals={1} value={val("handles", "diameter")}
              onChange={(v) => edit((p) => updateMachining(p, "handles", { diameter: v as number }))} />
            <Num path="machining.handles.edgeDistance" label={`${t.profileEditor.field.handles} · ${t.profileEditor.field.handleEdgeDistance}`} decimals={1} value={val("handles", "edgeDistance")}
              onChange={(v) => edit((p) => updateMachining(p, "handles", { edgeDistance: v as number }))} />
            <Num path="machining.frontFixingInset" decimals={1} value={m.frontFixingInset ?? MACHINING_DEFAULTS.frontFixingInset}
              onChange={(v) => edit((p) => updateMachiningRoot(p, { frontFixingInset: v as number }))} />
          </FieldGrid>
        </Group>
        <Group title={mt.groups.grooves}>
          <FieldGrid>
            <Num path="machining.grooveClearance" decimals={2} value={m.grooveClearance ?? MACHINING_DEFAULTS.grooveClearance}
              onChange={(v) => edit((p) => updateMachiningRoot(p, { grooveClearance: v as number }))} />
          </FieldGrid>
        </Group>
      </div>
      <Group title={mt.groups.dxfLayers} hint={mt.dxfHint}>
        <FieldGrid min="13rem">
          {(["outline", "bore", "boreBack", "edgeBore", "groove", "grooveBack"] as const).map(layer)}
        </FieldGrid>
      </Group>
    </div>
  );
}
