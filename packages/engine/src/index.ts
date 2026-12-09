export { ENGINE_VERSION } from "./version.ts";
export * from "./design.ts";
export * from "./profile.ts";
export * from "./errors.ts";
export * from "./messages.ts";
export { parseDesign, parseProfile, resolveCabinet } from "./normalize.ts";
export type { ResolvedCabinet, ResolvedColumn, ResolvedSection } from "./normalize.ts";
export { sampleSwissWorkshop } from "./samples/swiss-workshop.ts";
export * from "./parts.ts";
export { hingeCount, selectSlide } from "./derive.ts";
export { deriveParts, type DeriveResult } from "./engine.ts";
export * from "./money.ts";
export { computeCost, type CostLine, type CostResult, type CostCategory, type CostUnit } from "./cost.ts";
export { computePrice, findMarket, findChannel, type Price } from "./price.ts";
export {
  nestParts, nestingInput, nestingKey, profileKerf, NESTING_ALGORITHM,
  type NestingInput, type NestingBoardInput, type NestingPart, type NestingResult, type NestingResolver, type BoardNesting, type NestedSheet,
  type Placement, type Cut, type SheetRect,
} from "./nesting.ts";
export { createQuote, type Quote, type QuoteOptions } from "./quote.ts";
export { createBuild, boardUse, edgeUse, type Build, type BuildOptions, type BoardUse, type EdgeUse } from "./build.ts";
export { layoutParts, type Axis, type PlacedPart, type PartLayout, type CabinetPlacement } from "./layout.ts";
export { profileReferenceIssues } from "./normalize.ts";
export { validateProfile, diffProfiles, profileReferences, PROFILE_REFERENCE_KEYS, type ProfileChange, type ProfileChangeKind, type ProfileItemKind } from "./profile-tools.ts";
export {
  normalizeIban, isValidIban, formatIban, isQrIban, mod10Recursive, qrReference, isValidQrReference, creditorReference, isValidCreditorReference,
} from "./iban.ts";
export { designFeatures, designSimilarity, SIMILARITY_WEIGHTS, type DesignFeatures, type DesignSimilarity } from "./similarity.ts";
export {
  COST_CATEGORIES, RELIABLE_JOBS, MIN_FIT_JOBS, cabinetType, calibrationMarket, calibrateJobs, gapPairs, gapMetrics, pctGap, outlierFlags,
  fitCategoryFactors, fitScale, suggestCalibration, applyAdjustments,
  type CategoryCosts, type CabinetType, type CalibrationJob, type CalibrationStatus, type CalibrationResult, type Measure, type GapPair, type GapMetrics,
  type CategoryFitRow, type CategoryFitOptions, type CategoryFit, type CostSuggestion, type ChannelSuggestion, type CalibrationSuggestions,
  type SuggestOptions, type Adjustment,
} from "./calibration.ts";
export { connectorBores, connectorStations, hingeCentres, machiningOf, shelfPinHeights } from "./drilling.ts";
export {
  machineParts, machiningFrame, operationCounts, sideDirection, toCabinet, toLocal,
  type Bore, type BorePurpose, type Groove, type GroovePurpose, type MachiningEdge, type MachiningFace, type MachiningProgram, type MachiningResult,
  type Operation, type PieceFrame, type PieceMachining,
} from "./machining.ts";
