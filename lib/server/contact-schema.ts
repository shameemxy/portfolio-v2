import { z } from "zod";
import { checkField, INTENTS, SOURCES, type FieldName, type Intent } from "@/components/contact/fields";

function field(name: FieldName) {
  return z.string().transform((raw, context) => {
    const result = checkField[name](raw);
    if (result.ok) return result.value;
    context.addIssue({ code: "custom", message: result.error });
    return z.NEVER;
  });
}

export const contactSchema = z.object({
  name: field("name"),
  contact: field("contact"),
  details: field("details"),
  intent: z.enum(Object.keys(INTENTS) as [Intent, ...Intent[]]),
  source: z.enum(SOURCES),
  // Hidden from people. Anything typed here came from a script.
  website: z.literal("").optional(),
});

export type ContactMessage = Omit<z.output<typeof contactSchema>, "website">;
