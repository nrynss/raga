/** The scales of the ragas as they are written. */

/** The notes above Sa by their usual names. These ragas use none of the notes that share a pitch with another name. */
const SWARAS = ["S", "R₁", "R₂", "G₂", "G₃", "M₁", "M₂", "P", "D₁", "D₂", "N₂", "N₃"] as const;

const line = (notes: readonly number[]): string[] => notes.map((n) => SWARAS[n]!);
/** From Sa up to the next Sa. */
export const upLine = (notes: readonly number[]): string => [...line(notes), "Ṡ"].join(" ");
export const downLine = (notes: readonly number[]): string => ["Ṡ", ...line(notes).reverse()].join(" ");
