/** AI provider abstraction: cloud and local models behind one interface. Builds and parses requests; never touches the network itself. */
export * from "./types.ts";
export { complete, listModels, completionRequest, completionText, completionUsage, cleanAnswer, parseJsonAnswer, REASONING_ALLOWANCE } from "./adapters.ts";
export { checkModel, resolveRoute, RED_PNG_BASE64, type RouteProblem, type RouteStatus } from "./probes.ts";
export { habitsText, unitFamilies, MIN_HABIT_DESIGNS } from "./habits.ts";
export {
  runIntake, validateProposal, extractAnswer, normalisePath, pathExists, uncertainPaths, intakeSystemPrompt, repairText, examplesText,
  runRework, reworkText, enforceKept, MAX_EARLIER, RULE_ASK, ruleAsk, workshopRulesText, baseRulesText, type RuleSuggestion, checkText, overlayCheckText, frameText,
  DESIGN_DESCRIPTION, INTAKE_INSTRUCTION, notesLanguage, DEFAULT_MAX_REPAIRS, EXAMPLES_HEADING, MAX_EXAMPLES, INDUSTRY_DEFAULTS, defaultsText, defaultsFor, gridText, moduleText, rulesText,
  type IntakeDefaults, type WorkshopKnowledge,
  type DrawingImage, type IntakeAttempt, type IntakeExample, type IntakeOptions, type IntakeProblem, type IntakeProgress, type IntakeResult, type DrawingFrame, type DrawingBoxes, boxesOf,
  type ReworkOptions, type ReworkPart, type KeptValue, type KeptConflict, type ReworkResult,
} from "./intake.ts";
export {
  runRoomIntake, roomSystemPrompt, readRoom, ROOM_INSTRUCTION,
  type RoomReading, type RoomWall, type RoomOpening, type RoomBox, type RoomObstacle, type RoomSlope, type RoomDimension, type RoomPoint, type RoomIntakeOptions, type RoomIntakeResult,
} from "./room-intake.ts";
export {
  RULE_PACKS, rulePack, packKey, splitPackKey, packRulesFor, packNeedsSystem, packSheet, packRules, packValues,
  type RulePack, type PackRule, type PackValue, type PackTexts, type AppliedPackRule, type GeneralRuleKey, type SwissRuleKey, type SwissValueKey,
} from "./packs.ts";
export {
  packGroup, BUILTIN_TOKENS, BUILTIN_GROUPS, UNGROUPED, isBuiltinToken, tokenValues, defaultsOf, tokenText, resolveTokens,
  type BuiltinToken, type TokenGroup, type TokenValue,
} from "./tokens.ts";
export { embed, embeddingRequest, embeddingVectors, probeEmbedding, hasEmbeddings, cosineSimilarity } from "./embeddings.ts";
export {
  runJobExtraction, runPriceListExtraction, jobSystemPrompt, jobUserText, priceListSystemPrompt, priceItem, parseAmount, parseDate,
  JOB_DOCUMENT_KINDS, JOB_FIELDS, PRICE_CATEGORIES, PRICE_UNITS, MAX_TEXT,
  type JobDocumentKind, type JobField, type JobProposal, type JobExtractionResult, type JobExtractionOptions,
  type PriceCategory, type PriceUnit, type PriceItem, type PriceListProposal, type PriceListResult, type PriceListOptions,
} from "./extraction.ts";
export {
  CATALOGUE, catalogueModel, downloadSize, modelSpec, tooLarge, recommend, checksFor, ensureBuiltin, builtinProvider, autoRoutes, forgetModel, BUILTIN_ID,
  type CatalogueModel, type CatalogueFile, type ModelSpec,
} from "./catalogue.ts";
