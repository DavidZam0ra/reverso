import { z } from "zod";

/** JSON Schema of the arguments of a tool, from the Zod schema that validates them. */
export function toolParameters(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _dialect, ...parameters } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return parameters;
}

/** What the user wrote goes between tags, as data: it cannot close its own tag and pass the rest off as instructions. */
export function asData(text: string, tag: string): string {
  const own = new RegExp(`<\\/?\\s*${tag}\\s*>`, "gi");
  return `<${tag}>\n${text.replace(own, " ")}\n</${tag}>`;
}

/** Cuts a text of the user that goes to the model, so one note cannot fill the context. */
export const cut = (text: string | null, maxLength: number) => (text && text.length > maxLength ? `${text.slice(0, maxLength)}…` : text);
