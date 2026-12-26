export { ENGINE_VERSION } from "./version.ts";
export * from "./design.ts";
export * from "./feet.ts";
export * from "./corners.ts";
export * from "./depth-corners.ts";
export * from "./corner-edits.ts";
export * from "./textures.ts";
export { DESIGN_V1_VERSION, DesignV1Schema, CabinetV1Schema, ColumnV1Schema, SectionV1Schema, designV1JsonSchema, type DesignV1, type DesignV1Input, type CabinetV1, type ColumnV1, type SectionV1 } from "./design-v1.ts";
export { migrateDesign, migrateDesignPath, downgradeDesignPath, v1PathOf, downgradeDesign } from "./migrate.ts";
export { diffDesigns, valueAtPath, withValueAtPath, type DesignChange, type DiffKind } from "./diff.ts";
export * from "./tree.ts";
export {
  resolveMaterial, resolveHandle, resolveSlot, resolveHandleAlong, chainOf, elementSlot, frontSlot, slotOfRef, profileBoardOf,
  type MaterialLevel, type ValueSource, type ResolvedMaterial, type MaterialLevelEntry,
} from "./materials.ts";
export * from "./profile.ts";
export { GENERIC_PANELS, STANDARD_BOARDS, type GenericPanel } from "./standard-boards.ts";
export { DIMENSION_SYSTEMS, DIMENSION_STANDARDS, dimensionStandard, gridWidths, gridHeights, nearestGridSize, type DimensionSystem, type DimensionStandard } from "./standards.ts";
export * from "./errors.ts";
export * from "./messages.ts";
export { parseDesign, parseProfile, resolveCabinet, designStructureIssues, designReferenceIssues, resolvedNodes, cabinetNodes } from "./normalize.ts";
export type {
  ResolvedCabinet, ResolvedColumn, ResolvedNode, ResolvedElement, ResolvedFront, ResolvedLeaf, ResolvedHandle, ResolvedShelf, ResolvedPulloutShelf,
  ResolvedRail, ResolvedDrawers, ResolvedDrawerFront, ResolvedBack, ResolvedCutout,
} from "./normalize.ts";
export { sampleSwissWorkshop } from "./samples/swiss-workshop.ts";
export * from "./parts.ts";
export { canTurn, isTurned, setTurned, turnedKeys } from "./grain.ts";
export { askedThickness, boardAt, carcassPiece, carcassThickness, genericOf, kindThickness, missingPanel, thicknessesOf, thicknessFor, type CarcassKind, type CarcassPiece } from "./board-thickness.ts";
export { bandOf, BUILT_IN_EDGING, edgesFor, edgingRule, pieceEdgesOf, withPieceEdges, type EdgeCases } from "./edging.ts";
export { carryPieces, pieceEdges, pieceFinish, pieceKey, setPieceEdges, prunePieces, setPieceFinish, slotOfRole, withoutPieces, type PieceRef } from "./pieces.ts";
export { hingeCount, selectSlide, handleHoleCount, hingeOf, leafHinges, feetRule, WALL_HANGERS, type FittingKey } from "./derive.ts";
export { HARDWARE_ROLES, ROLE_KIND, STANDARD_HARDWARE, STANDARD_PREFIX, hardwareFor, hardwareOf, roleDefault, roleOf, type HardwareRole } from "./hardware-catalog.ts";
export { deriveParts, type DeriveResult } from "./engine.ts";
export * from "./money.ts";
export { computeCost, type CostLine, type CostResult, type CostCategory, type CostUnit } from "./cost.ts";
export { computePrice, findMarket, findChannel, type Price } from "./price.ts";
export {
  nestParts, nestingInput, nestingKey, profileCutting, profileKerf, recutsOf, DEFAULT_MAX_RECUTS, NESTING_ALGORITHM,
  type NestingInput, type NestingBoardInput, type NestingPart, type NestingResult, type NestingResolver, type BoardNesting, type NestedSheet,
  type Placement, type Cut, type CuttingChoice, type SheetRect,
} from "./nesting.ts";
export { createQuote, type Quote, type QuoteOptions } from "./quote.ts";
export { createBuild, boardUse, edgeUse, type Build, type BuildOptions, type BoardUse, type EdgeUse } from "./build.ts";
export { layoutParts, turnedBox, turned as turnedPart, type Axis, type PlacedCut, type PlacedPart, type PartLayout, type CabinetPlacement } from "./layout.ts";
export { profileReferenceIssues } from "./normalize.ts";
export { validateProfile, diffProfiles, profileReferences, renameEdgingBand, constructionValue, freeRuleId, activeRules, isBaseRule, tokensIn, TOKEN_REFERENCE, PROFILE_REFERENCE_KEYS, FITTING_KEYS, type ProfileChange, type ProfileChangeKind, type ProfileItemKind } from "./profile-tools.ts";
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
  type Bore, type BorePurpose, type Cutout, type Groove, type GroovePurpose, type MachiningEdge, type MachiningFace, type MachiningProgram, type MachiningResult,
  type Operation, type PieceFrame, type PieceMachining,
} from "./machining.ts";
export { TEMPLATE_IDS, templateCabinet, templateDesign, withoutGlass, type TemplateId, type TemplateOptions } from "./templates.ts";
export {
  resolvedCabinetOf, resolvedNodeOf, updateCabinet, updateColumn, updateNode, updateElement, addElementAt, remove, nudge, moveElement, elementRange, boardRoom, split, splitAt, merge,
  setFront, frontSpan, setSpan, setNodeSize, mirrorCabinet, setColumnWidth, setCabinetWidth, setColumnSize, setCabinetSize, setTopSlope, equaliseColumns, moveCutout, nudgeUpright, addColumnAt, nextCabinetId, addCabinetFromTemplate,
  setMaterial, setPanel, setTexture, setHandle, setHandleOffset, withHandleOffset, setDepthPosition, alignDepths, setCabinetThickness, setUnitPieceBoard, unitPieceBoard, cabinetCompartments, updateTrim, addTrim, removeTrim, setFiller, setTrimRun, splitTrim, joinTrim, addWorktop, addFascia,
  type Redistribution, type ApplyScope, type HandleScope, type NewElement, type EditResult,
} from "./edit.ts";
export { alignToRaised, ALIGN_TOLERANCE, handleDefaults, HIGH_DOOR, LOW_DOOR, SIDE_TOLERANCE } from "./align.ts";
export * from "./trims.ts";
export * from "./plinths.ts";
export { PLINTH_SETBACK_MAX, plinthBaseAt, setUnitPieceDepth, unitPieceDepth, type PieceDepth, type PieceDepthState } from "./piece-depth.ts";
export * from "./boards.ts";
export * from "./wall-units-follow.ts";
export * from "./overlaps.ts";
export * from "./drag-cabinet.ts";
export { overlapFixes, type OverlapFix } from "./overlap-fixes.ts";
export * from "./place-cabinet.ts";
export * from "./clipboard.ts";
export { minColumnWidth, columnContent, columnMinWidth, columnSizeRange, slopeHeightRange, slopeMinHeight, type ColumnContent } from "./limits.ts";
export {
  MAX_SLOPE_ANGLE, slopeOf, topAt, ceilingAt, frontHeightAt, leafEdges, leafHingeHeight, slopedBackEdges, type SlopeGeometry,
} from "./slope.ts";
export { columnRuns, columnSize, runOf, runBack, uprightOf, type ColumnRun } from "./carcass.ts";
export {
  PROJECT_SCHEMA_VERSION, LEGACY_MEUBLE_ID, MAX_MEUBLES, MEUBLE_GAP, MeubleSchema, ProjectDesignSchema, isProjectDesign, migrateProjectDesign, meubleName,
  meubleDesign, meubleOf, meublePath, splitMeublePath, withMeubleDesign, newMeubleId, freeMeubleName, projectOf, addMeuble, duplicateMeuble, renameMeuble,
  removeMeuble, moveMeuble, parseProjectDesign, flatCabinetId, flattenProject, meubleOfCabinet, createProjectBuild, createProjectQuote, quoteLines, sumPrices,
  type Meuble, type MeubleInput, type ProjectDesign, type ProjectDesignInput, type MeubleBuild, type ProjectBuild, type QuoteLine, type ProjectQuote,
} from "./project.ts";
export { placeHandle, handleSegment, HANDLE_MACHINING, type HandleFrame, type HandlePlace } from "./handle-place.ts";
export { cabinetDepth, cabinetEdges, setCabinetEdge, slideCabinet, CABINET_DEPTHS, type CabinetDepthState, type CabinetEdge } from "./cabinet-depth.ts";
export { backLine, cabinetY, cabinetYs, depthPositionOf, resolvedY, type DepthPosition } from "./depth-position.ts";
