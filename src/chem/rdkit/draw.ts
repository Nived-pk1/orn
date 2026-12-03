/**
 * Drawing options and the drawing itself for the RDKit adapter. RDKit draws atom map numbers as part of the atom label and has
 * no option to hide them, so a depiction without them is drawn from RDKit's own canonical SMILES with the `:n` removed (the
 * atom order is the SMILES order, so a highlight by map number still finds its atoms). A molfile's coordinates are lost in
 * that case: it is drawn again from the SMILES. Highlights are by atom map number (`highlightAtomMaps`), found from the
 * canonical SMILES and RDKit's `_smilesAtomOutputOrder`; a map number that is not in the structure highlights nothing.
 */
import { CONDENSED_BOND_FACTOR, FIXED_SCALE_BOND_UNITS, FIXED_SCALE_FACTOR, FULL_BOND_FACTOR, LABEL_GLYPH_PX, MIN_BOND_LINE_PX } from '../contracts';
import type { DrawDetails } from '../depiction-options';
import { clearOfSubscripts } from './clear-subscripts';
import { blockGeometry, crowdingOf, crowdingScore } from './crowding';
import { isTrap } from './errors';
import { drawAllAtoms } from './full-mode';
import { labelsTouch, SPREAD_PADDING, spreadFragments } from './fragments';
import { condensedLabels, groupLabels, tooSmallForSkeletal } from './modes';
import { withHandle } from './scope';
import { indexesOfMaps, outputOrder, smilesAtoms } from './smiles-atoms';
import type { RdkitMol, RdkitModule } from './types';

/** The size RDKit gave a drawing in its viewBox ("0 0 W H"); `undefined` when there is none or it is not two positive numbers. */
export function viewBoxSize(svg: string): { readonly width: number; readonly height: number } | undefined {
  const found = /viewBox=["']\s*0[\s,]+0[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/.exec(svg);
  const width = found === null ? Number.NaN : Number(found[1]);
  const height = found === null ? Number.NaN : Number(found[2]);
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 ? { width, height } : undefined;
}

const GLYPH_PER_FONT = 0.73;
const fontFor = (bondPx: number): number => Math.round((LABEL_GLYPH_PX / GLYPH_PER_FONT) * FIXED_SCALE_BOND_UNITS / bondPx);
/** RDKit's own blank edge, a share of the picture: divided for a lengthened drawing, so the edge stays as wide as it was (8.5h C2). */
const DRAWING_PADDING = 0.05;
/** `MIN_BOND_LINE_PX` in the SVG units of a drawing shown at `bondPx` per `FIXED_SCALE_BOND_UNITS`; 0 without a bond standard. */
const leastLine = (bondPx: number): number => (bondPx > 0 ? (MIN_BOND_LINE_PX * FIXED_SCALE_BOND_UNITS) / bondPx : 0);

/** `allAtoms`: only for an all-atom request with a bond standard (`Depiction.allAtoms`). */
export type DrawResult = { readonly ok: true; readonly svg: string; readonly allAtoms?: boolean } | { readonly ok: false; readonly error: string };

/**
 * One drawing of `mol`, in the mode of `details` (the molecule is never changed: Condensed adds `atomLabels` to the drawing options,
 * Full draws a copy that has its hydrogens). `modes.ts` explains the two.
 */
export function svgOf(module: RdkitModule, mol: RdkitMol, details: DrawDetails, atoms: readonly number[]): DrawResult {
  const own = drawOne(module, mol, details, atoms);
  // unbonded parts (ions) whose labels touch are drawn apart (8.7); a structure with generic group labels is left alone (a molblock
  // would lose them). With all atoms the parts are spread after the hydrogens are added: full-mode.ts.
  if (!own.ok || !details.fixedScale || details.mode === 'full') return own;
  const spread = spreadFragments(mol.get_molblock?.() ?? '');
  if (spread !== undefined && labelsTouch(own.svg) && Object.keys(groupLabels(mol)).length === 0) {
    const drawn = withHandle(
      () => module.get_mol(spread, '{"removeHs":false}'),
      (apart) => drawOne(module, apart, details, atoms, SPREAD_PADDING),
    );
    if (drawn.opened) return drawn.value;
  }
  return own;
}


function drawOne(module: RdkitModule, mol: RdkitMol, details: DrawDetails, atoms: readonly number[], padding?: number): DrawResult {
  // a fixed scale: the canvas fits the molecule (-1 x -1) and `scalingFactor` gives every drawing the same bond length
  // `bondPx`: labels set apart from the bond length: the font is fixed in SVG units so that, shown at `bondPx` per bond, a capital letter is LABEL_GLYPH_PX high (glyph = 0.73 of the font; RDKit reads `fixedFontSize` as a whole number, a fraction is ignored)
  const font = details.bondPx > 0 ? { fixedFontSize: fontFor(details.bondPx) } : {};
  const size = details.fixedScale ? { width: -1, height: -1, scalingFactor: FIXED_SCALE_FACTOR, clearBackground: false, ...font } : { width: details.width, height: details.height };
  const sized = atoms.length === 0 ? size : { ...size, atoms };
  const base = padding === undefined ? sized : { ...sized, padding };
  if (details.mode === 'full') {
    const atomLabels = groupLabels(mol);
    const options = Object.keys(atomLabels).length === 0 ? base : { ...base, atomLabels };
    const drawn = drawAllAtoms(module, mol, JSON.stringify(options), leastLine(details.bondPx));
    if (drawn === undefined) return { ok: false, error: 'the structure could not be drawn with all its hydrogens' };
    if (details.bondPx === 0) return { ok: true, svg: drawn.svg };
    if (drawn.score === 0) return { ok: true, svg: drawn.svg, allAtoms: true };
    // too crowded: Condensed (at the standard without the Full factor) when THAT drawing passes the check, and the answer says so; a
    // structure crowded in every mode keeps the mode asked for, with no line (8.5h C1)
    const plain = svgOf(module, mol, { ...details, mode: 'condensed', bondPx: Math.round(details.bondPx / FULL_BOND_FACTOR) }, atoms);
    if (!plain.ok) return plain;
    const helps = crowdingScore(crowdingOf(plain.svg, mol.get_molblock?.() ?? '', leastLine(details.bondPx / FULL_BOND_FACTOR))) === 0;
    return helps ? { ...plain, allAtoms: false } : { ok: true, svg: drawn.svg, allAtoms: true };
  }
  // at most two carbons say little as bare lines (8.7b): a textbook drawing (fixed scale) is Condensed in Skeletal too. A mechanism step (asked
  // with atom positions) keeps its drawing; it stays skeletal if RDKit cannot label the carbons
  const small = details.mode === 'skeletal' && details.fixedScale && !details.atomPositions && tooSmallForSkeletal(mol);
  const promoted = small ? condensedLabels(module, mol) : undefined;
  if (details.mode === 'condensed' || promoted !== undefined) {
    const atomLabels = promoted ?? condensedLabels(module, mol);
    if (atomLabels === undefined) return { ok: false, error: 'the structure could not be drawn with its carbons labelled' };
    // longer bonds, the same labels (8.5h C2): the picture grows, the viewer's scale does not change
    // (a structure with no bond, a salt of bare ions, has nothing to lengthen and is not spread apart)
    const longer = details.bondPx > 0 && (blockGeometry(mol.get_molblock?.() ?? '')?.bond ?? 0) > 0 ? { scalingFactor: FIXED_SCALE_FACTOR * CONDENSED_BOND_FACTOR, padding: DRAWING_PADDING / CONDENSED_BOND_FACTOR } : {};
    return { ok: true, svg: clearOfSubscripts(mol.get_svg_with_highlights(JSON.stringify({ ...base, ...longer, atomLabels })), atomLabels) };
  }
  return { ok: true, svg: mol.get_svg_with_highlights(JSON.stringify(base)) };
}

function orderOf(mol: RdkitMol): readonly number[] | undefined {
  try {
    return outputOrder(mol.get_prop('_smilesAtomOutputOrder'));
  } catch (error) {
    if (isTrap(error)) throw error;
    return undefined;
  }
}

const NO_MAPS: DrawResult = { ok: false, error: 'the atom map numbers of the structure could not be located' };

export function drawMol(module: RdkitModule, mol: RdkitMol, details: DrawDetails): DrawResult {
  if (details.showAtomMaps && details.highlightAtomMaps.length === 0) return svgOf(module, mol, details, []);

  const smiles = mol.get_smiles();
  const atoms = smilesAtoms(smiles);
  if (atoms === undefined) return NO_MAPS;
  if (!atoms.some((atom) => atom.map !== undefined)) return svgOf(module, mol, details, []); // nothing to hide or to highlight

  if (details.showAtomMaps) {
    const indexes = indexesOfMaps(atoms, details.highlightAtomMaps, orderOf(mol));
    return indexes === undefined ? NO_MAPS : svgOf(module, mol, details, indexes);
  }
  const plain = withHandle(
    () => module.get_mol(smiles.replace(/:\d+\]/g, ']')),
    (unmapped) => svgOf(module, unmapped, details, indexesOfMaps(atoms, details.highlightAtomMaps, undefined) ?? []),
  );
  return plain.opened ? plain.value : { ok: false, error: 'the structure could not be drawn without its atom map numbers' };
}
