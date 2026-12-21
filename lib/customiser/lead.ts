/**
 * The home designer's "send my design" action state. Outside the
 * `"use server"` module because such a module may only export async functions.
 */
export const DESIGN_FIELDS = ["name", "email", "phone", "message"] as const;

export type DesignField = (typeof DESIGN_FIELDS)[number];

export type DesignState = {
  status: "idle" | "ok" | "error";
  message: string;
  fieldErrors?: Partial<Record<DesignField, string>>;
  values?: Partial<Record<DesignField, string>>;
};

export const EMPTY_DESIGN_STATE: DesignState = { status: "idle", message: "" };
