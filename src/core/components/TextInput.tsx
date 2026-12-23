/**
 * Text Input
 *
 * The site's text field, and the classes that make it.
 *
 * `TextInput` is an `<input>` with that look at full width; anything else it
 * needs comes through `className`. A `<textarea>`, or a field that sizes
 * itself another way, takes `textInputClasses` and adds its own.
 *
 * The same class string was written out at every field.
 *
 * @module core/components/TextInput
 */

/** The look of a text field, without a width. */
export const textInputClasses =
  "px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan";

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  ref?: React.Ref<HTMLInputElement>;
}

/** A full-width text field. `className` adds to its classes. */
export function TextInput({ className, ref, ...rest }: TextInputProps) {
  return <input ref={ref} {...rest} className={`w-full ${textInputClasses}${className ? ` ${className}` : ""}`} />;
}
