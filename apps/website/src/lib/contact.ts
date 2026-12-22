import { z } from "zod";

/** The contact form, checked the same way in the page and in the function that sends it (functions/api/contact.ts). */
export const contactSchema = z.object({
  name: z.string().trim().min(1, "name").max(120),
  workshop: z.string().trim().max(160).optional().default(""),
  email: z.email("email").max(200),
  message: z.string().trim().min(10, "message").max(5000),
  demo: z.boolean().optional().default(false),
  lang: z.enum(["en", "fr", "de", "it"]).optional().default("en"),
  token: z.string().max(4096).optional().default(""),
  /** A field people never see: filled in, the message is dropped as spam. */
  website: z.string().max(0).optional().default(""),
});
export type ContactInput = z.input<typeof contactSchema>;
export type ContactField = "name" | "email" | "message";

/** The fields to correct, from the form's values. */
export function contactErrors(input: ContactInput): ContactField[] {
  const result = contactSchema.safeParse(input);
  if (result.success) return [];
  const fields = new Set<ContactField>();
  for (const issue of result.error.issues) {
    const f = issue.path[0];
    if (f === "name" || f === "email" || f === "message") fields.add(f);
  }
  return [...fields];
}
