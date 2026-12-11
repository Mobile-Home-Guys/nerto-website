/**
 * The customizer's send step — its action state, kept outside the
 * `"use server"` module because such a module may only export async
 * functions (the same reason `lib/walkthrough.ts` exists).
 */
export type CustomizerField = "name" | "phone" | "email";

export type CustomizerState = {
  status: "idle" | "error";
  message: string;
  fieldErrors?: Partial<Record<CustomizerField, string>>;
  /** Echoed back so a rejected submission does not wipe what was typed. */
  values?: Partial<Record<CustomizerField | "message", string>>;
};

export const EMPTY_CUSTOMIZER_STATE: CustomizerState = { status: "idle", message: "" };
