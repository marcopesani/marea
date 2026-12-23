type About = { about?: string };
export type NumberParam = About & {
  min: number;
  max: number;
  default: number;
  /** Values in beats become seconds before they reach the sound. */
  unit?: string;
  /** Can be moved by a signal while it plays. */
  live?: true;
};
export type Param =
  | NumberParam
  | (About & { options: readonly string[]; default: string })
  | (About & { color: string })
  | (About & { list: { min: number; max: number }; default: number[] })
  /** The id of a track, or the name of a mood value. */
  | (About & { ref: "track" | "mood" })
  | (About & { text: string });

/** One part of the catalogue, as plain data. */
export type Entry = {
  id: string;
  description: string;
  params: Record<string, Param>;
};

export type Catalogue = Record<"sources" | "effects" | "signals" | "scene", readonly Entry[]>;

export const isNumber = (param: Param): param is NumberParam => "min" in param;
