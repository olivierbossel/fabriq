/** The part of the Khronos glTF validator (Apache-2.0, tests only) the tests use. */
declare module "gltf-validator" {
  export interface ValidationReport {
    issues: { numErrors: number; numWarnings: number; numInfos: number; numHints: number; messages: Array<{ code: string; message: string; severity: number; pointer?: string }> };
  }
  export function validateBytes(data: Uint8Array, options?: { uri?: string; maxIssues?: number }): Promise<ValidationReport>;
}
