import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { categoryAttributes } from "@/db/schema";

export async function validateCategoryAttributeValues(
  categoryId: number,
  submitted: Record<string, string>
): Promise<
  | { values: { categoryAttributeId: number; value: string }[]; error: null }
  | { values: []; error: string }
> {
  const definitions = await db
    .select()
    .from(categoryAttributes)
    .where(eq(categoryAttributes.categoryId, categoryId));
  const definitionByKey = new Map(definitions.map((definition) => [definition.key, definition]));

  for (const key of Object.keys(submitted)) {
    if (!definitionByKey.has(key)) {
      return { values: [], error: `Unknown category detail: ${key}` };
    }
  }

  const values: { categoryAttributeId: number; value: string }[] = [];
  for (const definition of definitions) {
    const value = submitted[definition.key]?.trim() ?? "";
    if (!value) {
      if (definition.isRequired) {
        return { values: [], error: `${definition.label} is required.` };
      }
      continue;
    }

    const optionValues = Array.isArray(definition.options)
      ? definition.options
      : Object.keys(definition.options ?? {});
    if (definition.inputType === "select" && !optionValues.includes(value)) {
      return { values: [], error: `Choose a valid ${definition.label.toLowerCase()}.` };
    }
    if (definition.inputType === "boolean" && value !== "true" && value !== "false") {
      return { values: [], error: `${definition.label} must be yes or no.` };
    }
    if (definition.inputType === "number" && !Number.isFinite(Number(value))) {
      return { values: [], error: `${definition.label} must be a number.` };
    }
    if (definition.inputType === "url" && !z.string().url().safeParse(value).success) {
      return { values: [], error: `${definition.label} must be a valid URL.` };
    }

    values.push({ categoryAttributeId: definition.id, value });
  }

  return { values, error: null };
}
