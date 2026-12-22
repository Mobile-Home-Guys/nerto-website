/**
 * The AI preview's switch and limits. The preview repaints one of the
 * home's own photographs with the buyer's picks (`app/api/customizer/render`),
 * for homes whose photographs carry no cut-outs, and for any pick a cut-out
 * cannot show. It needs `GEMINI_API_KEY` on the server; without it the page
 * shows the guide's pictures and no preview button.
 *
 * `CUSTOMIZER_AI_MODEL` picks the model (default `gemini-3-pro-image`,
 * about $0.13 a render, the one the Tulsa and Westgate bakes use);
 * `CUSTOMIZER_AI_PER_VISITOR` and `CUSTOMIZER_AI_PER_DAY` set the limits.
 */
export const AI_PREVIEW = {
  model: process.env.CUSTOMIZER_AI_MODEL || "gemini-3-pro-image",
  perVisitor: Number(process.env.CUSTOMIZER_AI_PER_VISITOR) || 6,
  perDay: Number(process.env.CUSTOMIZER_AI_PER_DAY) || 150,
};

/** Whether the server can make previews: read on the server only, and passed to the page. */
export const aiPreviewOn = () => Boolean(process.env.GEMINI_API_KEY) && process.env.CUSTOMIZER_AI !== "off";
