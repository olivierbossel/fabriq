/** AI provider abstraction: cloud and local models behind one interface. Builds and parses requests; never touches the network itself. */
export * from "./types.ts";
export { complete, listModels, completionRequest, completionText, cleanAnswer, parseJsonAnswer } from "./adapters.ts";
export { checkModel, resolveRoute, RED_PNG_BASE64, type RouteProblem, type RouteStatus } from "./probes.ts";
export {
  runIntake, validateProposal, extractAnswer, normalisePath, pathExists, intakeSystemPrompt, repairText,
  DESIGN_DESCRIPTION, INTAKE_INSTRUCTION, DEFAULT_MAX_REPAIRS,
  type DrawingImage, type IntakeAttempt, type IntakeOptions, type IntakeProblem, type IntakeProgress, type IntakeResult,
} from "./intake.ts";
