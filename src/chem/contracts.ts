/**
 * Chemistry toolkit adapter — docs/ARCHITECTURE_DECISIONS.md ADR-009.
 * RDKit.js (MinimalLib, WASM) runs in the chem worker behind this interface; nothing else imports
 * RDKit. Derived facts are cached by (input hash, toolkit, version) and never stored canonically.
 */
import type { Species, StructureRep } from '@/core/schema';
import type { FindingDraft } from '@/core/validation/contracts';

/**
 * RDKit's CIP labels of the structure, as counts (step 4.3b follow-up, CHEM-006): atoms `R`, `S`, and the pseudo-asymmetric
 * lower-case `r`, `s`; double bonds `E`, `Z`. Unspecified elements are not counted here (see `unspecifiedStereocentres`); a
 * double bond whose geometry is not given is not listed by RDKit at all.
 */
export interface CipCounts {
  readonly R: number;
  readonly S: number;
  readonly r: number;
  readonly s: number;
  readonly E: number;
  readonly Z: number;
}

export interface StructureFacts {
  readonly canonicalSmiles?: string;
  readonly formula?: string;
  readonly charge?: number;
  readonly heavyAtomCount?: number;
  /** The number of carbon atoms (atomic number 6, isotopes and charges included; a dummy atom is not carbon), from RDKit's own atoms. */
  readonly carbonCount?: number;
  readonly specifiedStereocentres?: number;
  readonly unspecifiedStereocentres?: number;
  readonly hasDoubleBondStereo?: boolean;
  /** The CIP labels RDKit gave, counted; undefined when RDKit did not give stereo tags (a warning says so). */
  readonly cipCounts?: CipCounts;
  readonly aromatic?: boolean;
  readonly atomMaps: readonly number[];
  readonly warnings: readonly string[];
}

/**
 * Why a toolkit call did not answer (Phase 4 contract decisions Q7). ONLY `invalid` says the structure is bad (CHEM-001 fires
 * for it and for nothing else); `unavailable` (the toolkit did not load, crashed, or the worker is down) and `timeout` (the
 * worker was terminated after its per-call limit) say nothing about the structure and are shown as "check unavailable".
 */
export type ToolkitFailureReason = 'invalid' | 'unavailable' | 'timeout';

/**
 * `problem` says which way an `invalid` structure is bad (step 4.3b: CHEM-001 and CHEM-002): `unreadable` (RDKit cannot read the
 * notation, or the input was refused before RDKit saw it) or `sanitisation` (RDKit reads it without sanitising, but valence or
 * another sanitisation step fails). Present on every `invalid` outcome of `parse`; never on `unavailable` or `timeout`.
 */
export type InvalidProblem = 'unreadable' | 'sanitisation';

export type ParseOutcome =
  | { readonly ok: true; readonly facts: StructureFacts }
  | { readonly ok: false; readonly reason: 'invalid'; readonly problem: InvalidProblem; readonly error: string }
  | { readonly ok: false; readonly reason: Exclude<ToolkitFailureReason, 'invalid'>; readonly error: string };

/**
 * How a structure is drawn (equation step, part 4): `skeletal` (the default), `condensed` (every chain carbon labelled with its
 * hydrogens: CH3, CH2, CH, C; rings stay rings) or `full` (every hydrogen drawn with its own bond). A drawing option only: the stored
 * structure never changes, and the mode is part of every depiction key.
 */
export const STRUCTURE_MODES = ['skeletal', 'condensed', 'full'] as const;
export type StructureMode = (typeof STRUCTURE_MODES)[number];

/**
 * The fixed scale (equation step, part 5): a drawing made with `fixedScale: true` has the same bond length whatever the molecule, so a
 * methyl group is not blown up beside a long chain. RDKit draws it with `scalingFactor` `FIXED_SCALE_FACTOR` and the canvas fits the
 * molecule; the bond is then `FIXED_SCALE_BOND_UNITS` SVG units long (part 6: 37 gives 53.2 to 54.3 units, the bond of the card's own 128 x 80
 * drawing of ethanol, so a viewer shows it 1:1 with the card's line width and label size; measured over chains and rings in docs/PROGRESS.md
 * "Equation step, part 6"; part 5 used 100 and 147.5). A viewer scales the whole drawing by (the bond length it wants / `FIXED_SCALE_BOND_UNITS`).
 * A fixed-scale drawing also has no background rectangle (`clearBackground: false`), so it sits on the colour of its page.
 */
export const FIXED_SCALE_FACTOR = 37;
export const FIXED_SCALE_BOND_UNITS = 54;
/**
 * Step 8.5g B: a drawing with all atoms (mode `full`) with a bond standard is asked for and shown at this many times the context's standard
 * (labels stay `LABEL_GLYPH_PX`). When it falls back to Condensed it is drawn for the standard without this factor.
 */
export const FULL_BOND_FACTOR = 1.4;
/**
 * Step 8.5h C2: a Condensed drawing with a bond standard (`bondPx`) is MADE with bonds this many times as long, so that every bond between
 * two labels keeps at least 12 px of line (the labels stay `LABEL_GLYPH_PX`). The viewer shows it at the same units-per-px as any other
 * drawing of its context: the picture is simply larger, and a bond is `bondPx * CONDENSED_BOND_FACTOR` px on the page. A structure
 * with no bond is left as it is.
 */
export const CONDENSED_BOND_FACTOR = 1.8;
/** Step 8.5h C2: a bond between two labels with less line than this showing (px at `bondPx`) makes a drawing crowded. */
export const MIN_BOND_LINE_PX = 8;
/**
 * Labels set apart from the bond length (step 8.5e): a fixed-scale drawing asked with `bondPx` (the bond length the viewer shows it at, in px) has its atom
 * labels drawn with RDKit's `fixedFontSize`, so a capital letter is `LABEL_GLYPH_PX` high AS SHOWN at every bond length. RDKit's glyph is 0.73 of the font size
 * (measured, 8.5e notes).
 */
export const LABEL_GLYPH_PX = 13;
export const MIN_BOND_PX = 8;
export const MAX_BOND_PX = 200;

export interface DepictionOptions {
  readonly width: number;
  readonly height: number;
  readonly showAtomMaps: boolean;
  readonly highlightAtomMaps?: readonly number[];
  /** Absent: `skeletal`. */
  readonly mode?: StructureMode;
  /**
   * Absent or false: the drawing fits `width` x `height`. True: the drawing has the fixed bond length of `FIXED_SCALE_BOND_UNITS`; `width` and
   * `height` are not used (they must still be valid) and the answer's `width` and `height` are the real size of the drawing.
   */
  readonly fixedScale?: boolean;
  /** With `fixedScale`: the bond length the drawing will be shown at, in px (`MIN_BOND_PX` to `MAX_BOND_PX`, an integer); labels are then `LABEL_GLYPH_PX` high as shown. Absent: labels follow the bond. */
  readonly bondPx?: number;
  /**
   * Step 8.5 (ADR-038 "As built 8.5"): also answer where every MAPPED atom is in this drawing and which mapped atoms are bonded
   * (`Depiction.atoms`, `Depiction.bonds`). Needs `fixedScale: true`, `showAtomMaps: false` and no highlights (a programmer error
   * otherwise). The drawing then reads the structure WITH its explicit hydrogens, so a mapped hydrogen is an atom with a position.
   */
  readonly atomPositions?: boolean;
  /**
   * Step 8.5g (ADR-038 addendum "Placement"), with `atomPositions` only: draw the molecule turned. 0..23: (turn % 12) x 30 degrees
   * clockwise on screen; 12 and up mirrored left to right first. A mirrored drawing of a molecule with a wedge or hash bond is refused.
   */
  readonly turn?: number;
}

/** One mapped atom in the frame of `Depiction.svg`: its centre, and half the width and height of its label box (a plain carbon: a small circle). */
export interface DepictedAtom {
  readonly map: number;
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

/** The box of one glyph of an atom label (a letter, a hydrogen count, a charge sign), in the frame of `Depiction.svg` (step 8.5c C1: arrows and dots keep clear of them). */
export interface DepictedGlyph {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** A bond between two mapped atoms, by map number (`a` < `b`). */
export interface DepictedBond {
  readonly a: number;
  readonly b: number;
}

export interface Depiction {
  /** Step 8.5g B, only for mode `full` with `bondPx`: true: all atoms are drawn; false: too crowded, the drawing is Condensed (the screen says so). */
  readonly allAtoms?: boolean;
  /** hash(format, value, options, toolkit, toolkitVersion). */
  readonly key: string;
  /** Sanitised SVG document text. Displayed only via <img>/<image> data/blob URLs, never inlined. */
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  /** Only for a drawing made with `atomPositions`. Derived, like the drawing: never stored. */
  readonly atoms?: readonly DepictedAtom[];
  readonly bonds?: readonly DepictedBond[];
  /** Every label glyph of the drawing (mapped or not), with the atoms; derived, never stored. */
  readonly glyphs?: readonly DepictedGlyph[];
}

/** `refused`: the toolkit drew it, but the sanitiser refused the drawing (over the size cap, or not an svg): nothing is shown. */
export type DepictOutcome =
  | { readonly ok: true; readonly depiction: Depiction }
  | { readonly ok: false; readonly reason: ToolkitFailureReason | 'refused'; readonly error: string };

/** `invalid_smarts`: the pattern does not parse. `invalid`: the STRUCTURE does not parse. */
export type SmartsOutcome =
  | { readonly ok: true; readonly matches: boolean }
  | { readonly ok: false; readonly reason: ToolkitFailureReason | 'invalid_smarts'; readonly error: string };

export interface StructureToolkit {
  readonly name: string;
  readonly version: string;
  /** Resolves when loading has finished, successfully or not (never rejects): a toolkit that did not load answers `unavailable`. */
  ready(): Promise<void>;
  parse(structure: StructureRep): Promise<ParseOutcome>;
  /** Always answers sanitised SVG (or a failure value); nothing else leaves the chem worker as markup. */
  depict(structure: StructureRep, options: DepictionOptions): Promise<DepictOutcome>;
  matchesSmarts(structure: StructureRep, smarts: string): Promise<SmartsOutcome>;
}

/** L4 checks (CHEM-*) produced in the chem worker. Never blocking; never modify data. */
export interface ChemistryChecks {
  checkSpecies(species: Species): Promise<readonly (FindingDraft & { readonly ruleId: string })[]>;
  checkReactionBalance(request: {
    readonly reactants: readonly { readonly structure: StructureRep; readonly coefficient: number }[];
    readonly products: readonly { readonly structure: StructureRep; readonly coefficient: number }[];
  }): Promise<{ readonly balanced: boolean | 'unknown'; readonly differences: Readonly<Record<string, number>> }>;
}
