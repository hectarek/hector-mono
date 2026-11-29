// A calculator's example values, read the way its fields are read. The example is fixed, so a
// failure here is a broken example in src/finance/assumptions.ts, never something a reader can
// cause: it throws, and the prerender fails.
export function readExample<Form, Input>(
  readForm: (
    form: Form,
  ) => { ok: true; input: Input } | { ok: false; problem: string },
  form: Form,
): Input {
  const reading = readForm(form);
  if (!reading.ok) {
    throw new Error(`The example is invalid: ${reading.problem}`);
  }
  return reading.input;
}
