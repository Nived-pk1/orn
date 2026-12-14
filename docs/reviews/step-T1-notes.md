# Step T1: the name reader

## Spike (an offline name parser that already exists)

Looked on npm on 14 Dec 2026 (public queries only). OPSIN, the one parser that reads systematic names well, is Java; the packages that
would put it in a browser (`opsin-js`, `opsin-wasm` and similar names) do not exist (404), and the npm package called `opsin` is an
unrelated UI component. Nothing else offline and small enough was found. **Decision: build the parser in TypeScript**, JEE scope, as the design says.

## What was built

`src/chem/names/`: `mol.ts` (a small graph and a SMILES writer), `vocab.ts` (words), `build.ts` (puts parent, bonds, principal group and prefixes together),
`parse-name.ts` (the grammar), `read-compound.ts` (`readCompound`: data name or alias, then a structure code, then the parser).
`src/app/services/name-reader.ts` is the lazy port (`createChunkCache`), so the grammar is its own chunk.

Rules kept: a locant that is missing is NOT guessed. The parser returns every structure the name can mean; the reader asks RDKit (the chem worker) for each
canonical code and refuses when they are not all one compound ("a locant is missing"). An unknown word is refused and named. Stereo words (R/S, E/Z, cis/trans), salts
and fused rings are refused in this step: nothing is read that was not asked for. A cyclic anhydride is refused (a diacid's anhydride is a ring this reader does not build).

## Oracle (`tests/accuracy/name-reader.test.ts`)

Every species with a name and a SMILES structure, read by its canonical name and its IUPAC name, compared with the flat structure (stereo marks off).
Wrong readings must be 0. Numbers on 14 Dec 2026 (names read / refused / WRONG):

- demo data: 31 / 40 / 0
- `ORN-export-2026-12-13.orn.json`: 286 / 397 / 0 (chapters in the test output)
- `fable-work/accuracy/cases-names.json` (214 cases, 194 with a structure): 172 / 22 / 0

The first run found ONE wrong reading (butanedioic anhydride read as an open-chain anhydride); it is now refused, and the rule is in the builder.
