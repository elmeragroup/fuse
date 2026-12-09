import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/**
 * A key a model saved before the key existed leaves out, which decodes to `value`, so a model a
 * consumer saved against an earlier release still decodes.
 *
 * @template S - The key's schema.
 * @param schema - The key's schema.
 * @param value - What the key decodes to when it is left out, in its encoded form.
 * @returns The key's schema with the default.
 */
export const withDecodingDefault = <S extends Schema.Top>(schema: S, value: S["Encoded"]) =>
  schema.pipe(Schema.withDecodingDefaultKey(Effect.succeed(value)));
