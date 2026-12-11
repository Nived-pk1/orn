# Step 9.5, part D: the second-group attacks, for the reviewer to check (step 9.5c E)

Dataset: `ORN-export-2026-12-10-c.orn.json`. Generated from the app's own rule (`core/applicability/other-groups.ts`); no chemistry was judged by hand.

A "use" is one general reaction card with one compound of its reactant family. Uses: 7960. Flagged "<reagent> also reacts with the <group> group": 297. Refused by the rule: 3.

## Refused

The rule refuses these. The last column says what route search does with the use: it stops at the first check that refuses, so only `attacked` is left out for this reason. The 9.5 note said 2; the other two rows are left out by an earlier check.

| Compound | Card | Reagent | Group | Target (first that the rule refuses) | Route search |
|---|---|---|---|---|---|
| Ethyl 3-oxobutanoate | Acyloin condensation of esters (`rxn_acyloin-condensation`) | Sodium metal | Ketones | Benzoin | attacked |
| Methylglyoxal (2-oxopropanal) | Oxidation of aldehydes to carboxylic acids (`rxn_aldehyde-oxidation`) | Potassium permanganate | Ketones | 4-Oxo-4-phenylbutanoic acid | carbon |
| Ethyl 3-oxobutanoate | Reduction of β-keto esters (`rxn_beta-keto-ester-reduction`) | Sodium borohydride in NaOH | Ketones | Ethyl 3-oxobutanoate | statedOther |

## Flagged, by reagent

| Reagent | Uses |
|---|---|
| Sulfuric acid | 60 |
| Acyl halides | 36 |
| Hydrogen chloride | 29 |
| Alcohols | 28 |
| Nitric acid | 18 |
| Phosphorus pentachloride | 14 |
| Acid anhydrides | 12 |
| Hydrogen iodide | 11 |
| Sodium hydroxide | 10 |
| Zinc | 10 |
| Aluminium chloride | 9 |
| Haloalkanes | 9 |
| Lithium aluminium hydride | 6 |
| Acid (H⁺) | 5 |
| Hydrogen | 4 |
| Potassium permanganate | 4 |
| Sodium metal | 4 |
| Water | 4 |
| Ammonia | 3 |
| Aluminium isopropoxide | 2 |
| Chlorine | 2 |
| Grignard reagents | 2 |
| Iodine | 2 |
| Primary amines | 2 |
| Pyridine | 2 |
| Red phosphorus and HI | 2 |
| Bromine | 1 |
| Carboxylic acids | 1 |
| Hydrogen bromide | 1 |
| Hydrogen cyanide | 1 |
| Secondary amines | 1 |
| Sodium borohydride in NaOH | 1 |
| Thionyl chloride | 1 |

### Sulfuric acid (60)

| Compound | Card | Group |
|---|---|---|
| 2-Bromophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 2-Hydroxybenzenesulfonic acid | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 2-Hydroxybenzyl alcohol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Alcohols |
| 2-Nitrophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 2,4-Dinitrophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 2,4,6-Trinitrophenol (picric acid) | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 2′-Hydroxyacetophenone | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 3-Nitrophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 4-Bromophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 4-Hydroxybenzaldehyde | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 4-Hydroxybenzenesulfonic acid | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 4-Hydroxybenzoic acid | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Carboxylic acids |
| 4-Hydroxybenzyl alcohol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Alcohols |
| 4-Nitrophenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| 4′-Hydroxyacetophenone | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| Phenol | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| Phthalic anhydride | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Arenes |
| Salicylic acid (2-hydroxybenzoic acid) | Acylation of phenols with acid anhydrides (H2SO4) (`rxn_phenol-acylation-anhydride`) | Carboxylic acids |
| 2-Hydroxybenzyl alcohol | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 3-Bromobenzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 3-Nitrobenzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 4-Bromobenzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 4-Chlorobenzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 4-Hydroxybenzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 4-Hydroxybenzyl alcohol | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 4-Oxo-4-phenylbutanoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| Aspirin (2-acetoxybenzoic acid) | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| Benzene-1,2-dicarboxylic acid (phthalic acid) | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| Benzoic acid | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| Benzyl alcohol | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| Salicylic acid (2-hydroxybenzoic acid) | Esterification of alcohols with carboxylic acids (`rxn_alcohol-esterification`) | Arenes |
| 2-Bromoanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 2-Ethoxyethanol | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Alcohols |
| 2-Methylanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 2-Nitroanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 2′-Methoxyacetophenone | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 3-Methoxy-2-methylbutan-2-ol | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Alcohols |
| 3-Methoxy-3-methylbutan-2-ol | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Alcohols |
| 4-Bromoanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 4-Methylanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 4-Nitroanisole | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| 4′-Methoxyacetophenone | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| Methoxybenzene | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Arenes |
| trans-2-Ethoxycyclopentan-1-ol | Hydrolysis of ethers to alcohols (`rxn_ether-hydrolysis`) | Alcohols |
| Ethane-1,2-diol | Pinacol–pinacolone rearrangement of vicinal diols (`rxn_pinacol-rearrangement-vicinal-diols`) | Primary alcohols |
| Pinacol (2,3-dimethylbutane-2,3-diol) | Pinacol–pinacolone rearrangement of vicinal diols (`rxn_pinacol-rearrangement-vicinal-diols`) | Tertiary alcohols |
| 2-Hydroxybenzyl alcohol | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Alcohols |
| 3-Bromobenzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| 3-Nitrobenzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| 4-Bromobenzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| 4-Chlorobenzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| 4-Hydroxybenzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| 4-Hydroxybenzyl alcohol | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Alcohols |
| 4-Oxo-4-phenylbutanoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| Aspirin (2-acetoxybenzoic acid) | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| Benzene-1,2-dicarboxylic acid (phthalic acid) | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| Benzoic acid | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |
| Benzyl alcohol | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Alcohols |
| Salicylic acid (2-hydroxybenzoic acid) | Sulfonation of arenes with concentrated sulfuric acid (`rxn_arene-sulfonation-sulfuric-acid`) | Carboxylic acids |

### Acyl halides (36)

| Compound | Card | Group |
|---|---|---|
| 1-Aminoethanol | Acylation of alcohols (`rxn_alcohol-acylation`) | Primary amines |
| 1-Aminopropan-2-ol | Acylation of alcohols (`rxn_alcohol-acylation`) | Primary amines |
| 3-Aminobutan-2-ol | Acylation of alcohols (`rxn_alcohol-acylation`) | Primary amines |
| 4-Hydroxybenzoic acid | Acylation of phenols with acyl halides (pyridine) (`rxn_phenol-acylation-acyl-halide`) | Carboxylic acids |
| Salicylic acid (2-hydroxybenzoic acid) | Acylation of phenols with acyl halides (pyridine) (`rxn_phenol-acylation-acyl-halide`) | Carboxylic acids |
| 2-Bromoanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 2-Methylanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 2-Nitroanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 2′-Methoxyacetophenone | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 4-Bromoanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 4-Methylanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 4-Nitroanisole | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 4′-Methoxyacetophenone | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| Methoxybenzene | Ethers with acyl chlorides and a Lewis acid (`rxn_ether-acyl-chloride`) | Arenes |
| 2-Nitroaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 2,4,6-Tribromoaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 2,4,6-Trichloroaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 3-(Ethylamino)-1-phenylpropan-1-one | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Secondary amines |
| 3-Bromobenzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| 3-Nitroaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 3-Nitrobenzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| 4-Aminobenzenesulfonic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 4-Bromoaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 4-Bromobenzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| 4-Chlorobenzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| 4-Hydroxybenzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| 4-Nitroaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| 4-Oxo-4-phenylbutanoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| Aniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| Aspirin (2-acetoxybenzoic acid) | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| Benzene-1,2-dicarboxylic acid (phthalic acid) | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| Benzoic acid | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |
| Benzylamine | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Primary amines |
| Diphenylamine | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Secondary amines |
| N-Methylaniline | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Secondary amines |
| Salicylic acid (2-hydroxybenzoic acid) | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Carboxylic acids |

### Hydrogen chloride (29)

| Compound | Card | Group |
|---|---|---|
| Glucose cyanohydrin | Complete hydrolysis of cyanohydrins (α-hydroxy acids) (`rxn_cyanohydrin-hydrolysis`) | Primary alcohols |
| Propanone cyanohydrin (2-hydroxy-2-methylpropanenitrile) | Complete hydrolysis of cyanohydrins (α-hydroxy acids) (`rxn_cyanohydrin-hydrolysis`) | Tertiary alcohols |
| 1-Bromo-3-nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1-Chloro-3-nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1-Methyl-2-nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1-Methyl-3-nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1-Methyl-4-nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1,2-Dinitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1,3-Dinitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 1,4-Dinitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 2-Hydroxybenzyl alcohol | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Alcohols |
| 2-Nitroaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 2-Nitroanisole | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 2,4,6-Tribromoaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 2,4,6-Trichloroaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 2,4,6-Trinitrophenol (picric acid) | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| 3-(Ethylamino)-1-phenylpropan-1-one | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Secondary amines |
| 3-Nitroaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 4-Aminobenzenesulfonic acid | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 4-Bromoaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 4-Hydroxybenzyl alcohol | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Alcohols |
| 4-Nitroaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| 4-Nitroanisole | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |
| Aniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aromatic amines |
| Benzyl alcohol | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Alcohols |
| Benzylamine | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Primary aliphatic amines |
| Diphenylamine | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Secondary amines |
| N-Methylaniline | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Secondary amines |
| Nitrobenzene | Gattermann–Koch formylation of arenes (CO, HCl, AlCl3) (`rxn_arene-formylation-gattermann-koch`) | Nitro compounds |

### Alcohols (28)

| Compound | Card | Group |
|---|---|---|
| 3-Nitrobenzaldehyde | Acetal and ketal formation from aldehydes and ketones — aldehydes (`rxn_alcohol-acetal-formation-aldehydes`) | Arenes |
| 4-Hydroxybenzaldehyde | Acetal and ketal formation from aldehydes and ketones — aldehydes (`rxn_alcohol-acetal-formation-aldehydes`) | Arenes |
| Benzaldehyde | Acetal and ketal formation from aldehydes and ketones — aldehydes (`rxn_alcohol-acetal-formation-aldehydes`) | Arenes |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Acetal and ketal formation from aldehydes and ketones — aldehydes (`rxn_alcohol-acetal-formation-aldehydes`) | Arenes |
| 1-Phenylpropan-1-one | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 2′-Hydroxyacetophenone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 2′-Methoxyacetophenone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 4-Oxo-4-phenylbutanoic acid | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 4′-Hydroxyacetophenone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 4′-Methoxyacetophenone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| Acetophenone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| Benzil | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| Benzoin | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| Diphenylmethanone | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Arenes |
| 1-Phenylpropan-1-one | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| 2′-Hydroxyacetophenone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| 2′-Methoxyacetophenone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| 3-Nitrobenzaldehyde | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Aldehydes |
| 4-Hydroxybenzaldehyde | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Aldehydes |
| 4-Oxo-4-phenylbutanoic acid | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| 4′-Hydroxyacetophenone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| 4′-Methoxyacetophenone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| Acetophenone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| Benzaldehyde | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Aldehydes |
| Benzil | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| Benzoin | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| Diphenylmethanone | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Ketones |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Friedel–Crafts alkylation of arenes with alcohols (acid) (`rxn_arene-alkylation-alcohol`) | Aldehydes |

### Nitric acid (18)

| Compound | Card | Group |
|---|---|---|
| 2-Bromophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2-Hydroxybenzenesulfonic acid | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2-Hydroxybenzyl alcohol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2-Nitrophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2,4-Dinitrophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2,4,6-Trinitrophenol (picric acid) | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 2′-Hydroxyacetophenone | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 3-Nitrophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Bromophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Hydroxybenzaldehyde | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Hydroxybenzenesulfonic acid | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Hydroxybenzoic acid | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Hydroxybenzyl alcohol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4-Nitrophenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| 4′-Hydroxyacetophenone | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| Phenol | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |
| Salicylic acid (2-hydroxybenzoic acid) | Nitration of phenols with dilute nitric acid (`rxn_phenol-nitration-dilute`) | Arenes |

### Phosphorus pentachloride (14)

| Compound | Card | Group |
|---|---|---|
| 4-Hydroxybenzaldehyde | Aldehydes to geminal dihalides with PCl₅ (`rxn_aldehyde-pcl5`) | Phenols |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Aldehydes to geminal dihalides with PCl₅ (`rxn_aldehyde-pcl5`) | Phenols |
| Phthalamic acid (2-carbamoylbenzoic acid) | Dehydration of primary amides to nitriles (`rxn_amide-dehydration`) | Carboxylic acids |
| 2′-Hydroxyacetophenone | Ketones to geminal dihalides with PCl₅ (`rxn_ketone-pcl5`) | Phenols |
| 4-Oxo-4-phenylbutanoic acid | Ketones to geminal dihalides with PCl₅ (`rxn_ketone-pcl5`) | Carboxylic acids |
| 4′-Hydroxyacetophenone | Ketones to geminal dihalides with PCl₅ (`rxn_ketone-pcl5`) | Phenols |
| 2-Hydroxybenzyl alcohol | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Alcohols |
| 2′-Hydroxyacetophenone | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Ketones |
| 4-Hydroxybenzaldehyde | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Aldehydes |
| 4-Hydroxybenzoic acid | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Carboxylic acids |
| 4-Hydroxybenzyl alcohol | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Alcohols |
| 4′-Hydroxyacetophenone | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Ketones |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Aldehydes |
| Salicylic acid (2-hydroxybenzoic acid) | Phenols with phosphorus pentachloride (`rxn_phenol-pcl5`) | Carboxylic acids |

### Acid anhydrides (12)

| Compound | Card | Group |
|---|---|---|
| 2-Nitroaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 2,4,6-Tribromoaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 2,4,6-Trichloroaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 3-(Ethylamino)-1-phenylpropan-1-one | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Secondary amines |
| 3-Nitroaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 4-Aminobenzenesulfonic acid | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 4-Bromoaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| 4-Nitroaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| Aniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| Benzylamine | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Primary amines |
| Diphenylamine | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Secondary amines |
| N-Methylaniline | Friedel–Crafts acylation of arenes with acid anhydrides (AlCl3) (`rxn_arene-acylation-anhydride`) | Secondary amines |

### Hydrogen iodide (11)

| Compound | Card | Group |
|---|---|---|
| 2-Bromoanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 2-Methylanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 2-Nitroanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 2′-Methoxyacetophenone | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 3-Methoxy-2-methylbutan-2-ol | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alcohols |
| 3-Methoxy-3-methylbutan-2-ol | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alcohols |
| 4-Bromoanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 4-Methylanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 4-Nitroanisole | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| 4′-Methoxyacetophenone | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |
| Methoxybenzene | Zeisel's method: methoxy groups with HI, then AgNO₃ (`rxn_zeisel-methoxy-determination`) | Alkyl aryl ethers (anisole type) |

### Sodium hydroxide (10)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Addition of HCN to aldehydes and ketones (cyanohydrins) — aldehydes (`rxn_carbonyl-hcn-addition-aldehydes`) | Ketones with α-hydrogen |
| 4-Oxo-4-phenylbutanoic acid | Addition of HCN to aldehydes and ketones (cyanohydrins) — ketones (`rxn_carbonyl-hcn-addition-ketones`) | Carboxylic acids |
| Methylglyoxal (2-oxopropanal) | Aldol addition of aldehydes and ketones — ketones (`rxn_aldol-reaction-ketones`) | Aldehydes without α-hydrogen |
| Methylglyoxal (2-oxopropanal) | Cannizzaro reaction of aldehydes without α-hydrogen (`rxn_cannizzaro`) | Ketones with α-hydrogen |
| Phthalamic acid (2-carbamoylbenzoic acid) | Carboxylic acids with alkalis (`rxn_acid-alkali`) | Primary amides |
| 3-Nitrobenzaldehyde | Claisen-Schmidt condensation (`rxn_claisen-schmidt`) | Aldehydes without α-hydrogen |
| 4-Hydroxybenzaldehyde | Claisen-Schmidt condensation (`rxn_claisen-schmidt`) | Aldehydes without α-hydrogen |
| Benzaldehyde | Claisen-Schmidt condensation (`rxn_claisen-schmidt`) | Aldehydes without α-hydrogen |
| Methylglyoxal (2-oxopropanal) | Claisen-Schmidt condensation (`rxn_claisen-schmidt`) | Aldehydes without α-hydrogen |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Claisen-Schmidt condensation (`rxn_claisen-schmidt`) | Aldehydes without α-hydrogen |

### Zinc (10)

| Compound | Card | Group |
|---|---|---|
| 1,1,2,2-Tetrachloroethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Dichlorodifluoromethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Dichloromethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Hexachlorocyclohexane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Vicinal dihalides (vic-dihalides) |
| Iodoform | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| p,p′-Dichlorodiphenyltrichloroethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Tetrachloromethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Trichloromethane | Alkynes from 1,1,2,2-tetrahaloalkanes (zinc) (`rxn_tetrahaloalkane-dehalogenation`) | Geminal dihalides (gem-dihalides) |
| Methylglyoxal (2-oxopropanal) | Reformatsky reaction of aldehydes (α-halo ester, zinc) (`rxn_reformatsky-aldehydes`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Reformatsky reaction of ketones (α-halo ester, zinc) (`rxn_reformatsky-ketones`) | Aldehydes |

### Aluminium chloride (9)

| Compound | Card | Group |
|---|---|---|
| 2-Bromoanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 2-Methylanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 2-Nitroanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 2′-Methoxyacetophenone | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 4-Bromoanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 4-Methylanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 4-Nitroanisole | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| 4′-Methoxyacetophenone | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |
| Methoxybenzene | Friedel–Crafts acylation of arenes with acyl halides (AlCl3) (`rxn_arene-acylation-acyl-halide`) | Ethers |

### Haloalkanes (9)

| Compound | Card | Group |
|---|---|---|
| 2-Nitroaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 2,4,6-Tribromoaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 2,4,6-Trichloroaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 3-Nitroaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 4-Aminobenzenesulfonic acid | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 4-Bromoaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| 4-Nitroaniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| Aniline | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |
| Benzylamine | Friedel–Crafts alkylation of arenes with haloalkanes (AlCl3) (`rxn_arene-alkylation-haloalkane`) | Primary amines |

### Lithium aluminium hydride (6)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Reduction of aldehydes and ketones to alcohols — aldehydes (`rxn_carbonyl-reduction-to-alcohol-aldehydes`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Reduction of aldehydes and ketones to alcohols — ketones (`rxn_carbonyl-reduction-to-alcohol-ketones`) | Aldehydes |
| Phthalamic acid (2-carbamoylbenzoic acid) | Reduction of amides to amines (`rxn_ethanamide-lialh4`) | Carboxylic acids |
| 4-Oxo-4-phenylbutanoic acid | Reduction of carboxylic acids to primary alcohols (`rxn_acid-lah-reduction`) | Ketones |
| Aspirin (2-acetoxybenzoic acid) | Reduction of carboxylic acids to primary alcohols (`rxn_acid-lah-reduction`) | Esters |
| Phthalamic acid (2-carbamoylbenzoic acid) | Reduction of carboxylic acids to primary alcohols (`rxn_acid-lah-reduction`) | Amides |

### Acid (H⁺) (5)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Acetal and ketal formation from aldehydes and ketones — ketones (`rxn_alcohol-acetal-formation-ketones`) | Aldehydes |
| 3-Nitrobenzaldehyde | Friedel–Crafts alkylation of arenes with alkenes (acid) (`rxn_arene-alkylation-alkene`) | Aldehydes |
| 4-Hydroxybenzaldehyde | Friedel–Crafts alkylation of arenes with alkenes (acid) (`rxn_arene-alkylation-alkene`) | Aldehydes |
| Benzaldehyde | Friedel–Crafts alkylation of arenes with alkenes (acid) (`rxn_arene-alkylation-alkene`) | Aldehydes |
| Salicylaldehyde (2-hydroxybenzaldehyde) | Friedel–Crafts alkylation of arenes with alkenes (acid) (`rxn_arene-alkylation-alkene`) | Aldehydes |

### Hydrogen (4)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Reductive amination of aldehydes with a primary amine (`rxn_aldehyde-reductive-amination-primary`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Reductive amination of aldehydes with a secondary amine (`rxn_aldehyde-reductive-amination-secondary`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Reductive amination of aldehydes with ammonia (`rxn_aldehyde-reductive-amination-nh3`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Reductive amination of ketones with a secondary amine (`rxn_ketone-reductive-amination-secondary`) | Aldehydes |

### Potassium permanganate (4)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Oxidation of aldehydes to carboxylic acids (`rxn_aldehyde-oxidation`) | Ketones |
| But-3-yn-2-ol | Oxidation of alkynes with alkaline KMnO₄ (`rxn_alkyne-alkaline-permanganate`) | Secondary alcohols |
| But-3-yn-2-ol | Oxidative cleavage of alkynes with acidic KMnO₄ or K₂Cr₂O₇ (`rxn_alkyne-acidic-oxidative-cleavage`) | Secondary alcohols |
| Methylglyoxal (2-oxopropanal) | Vigorous oxidation of ketones (C–C cleavage) (`rxn_ketone-vigorous-oxidation`) | Aldehydes |

### Sodium metal (4)

| Compound | Card | Group |
|---|---|---|
| Aspirin (2-acetoxybenzoic acid) | Acyloin condensation of esters (`rxn_acyloin-condensation`) | Carboxylic acids |
| Ethyl 3-oxobutanoate | Acyloin condensation of esters (`rxn_acyloin-condensation`) | Ketones |
| 4-Oxo-4-phenylbutanoic acid | Carboxylic acids with active metals (`rxn_acid-active-metal`) | Ketones |
| Aspirin (2-acetoxybenzoic acid) | Carboxylic acids with active metals (`rxn_acid-active-metal`) | Esters |

### Water (4)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Aldehydes with calomel (black mercury) (`rxn_aldehyde-calomel-test`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Aldehydes with mercuric chloride (calomel test) (`rxn_aldehyde-mercuric-chloride-test`) | Ketones |
| Ethyl 3-oxobutanoate | Hydrolysis and decarboxylation of β-keto esters (ketones) (`rxn_beta-keto-ester-hydrolysis-decarboxylation`) | Ketones |
| Ethyl 3-oxobutanoate | Hydrolysis of esters to acid and alcohol (`rxn_ester-hydrolysis`) | Ketones |

### Ammonia (3)

| Compound | Card | Group |
|---|---|---|
| 4-Oxo-4-phenylbutanoic acid | Reductive amination of ketones with ammonia (`rxn_ketone-reductive-amination-nh3`) | Carboxylic acids |
| Ethyl 3-oxobutanoate | Reductive amination of ketones with ammonia (`rxn_ketone-reductive-amination-nh3`) | β-Keto esters |
| Methylglyoxal (2-oxopropanal) | Reductive amination of ketones with ammonia (`rxn_ketone-reductive-amination-nh3`) | Aldehydes |

### Aluminium isopropoxide (2)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Meerwein–Ponndorf–Verley reduction — aldehydes (`rxn_mpv-reduction-aldehydes`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Meerwein–Ponndorf–Verley reduction — ketones (`rxn_mpv-reduction-ketones`) | Aldehydes |

### Chlorine (2)

| Compound | Card | Group |
|---|---|---|
| (4-Chlorobutyl)benzene | Chlorination of arenes (Cl2, AlCl3) (`rxn_arene-chlorination`) | Haloalkanes |
| Benzal chloride (dichloromethylbenzene) | Chlorination of arenes (Cl2, AlCl3) (`rxn_arene-chlorination`) | Haloalkanes |

### Grignard reagents (2)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Grignard reagents with aldehydes give secondary alcohols (`rxn_grignard-aldehyde`) | Ketones |
| Methylglyoxal (2-oxopropanal) | Grignard reagents with ketones give tertiary alcohols (`rxn_grignard-ketone`) | Aldehydes |

### Iodine (2)

| Compound | Card | Group |
|---|---|---|
| 2′-Hydroxyacetophenone | Iodination of arenes (I2, HNO3) (`rxn_arene-iodination`) | Methyl ketones |
| 4′-Hydroxyacetophenone | Iodination of arenes (I2, HNO3) (`rxn_arene-iodination`) | Methyl ketones |

### Primary amines (2)

| Compound | Card | Group |
|---|---|---|
| Ethyl 3-oxobutanoate | Reductive amination of ketones with a primary amine (`rxn_ketone-reductive-amination-primary`) | Esters |
| Methylglyoxal (2-oxopropanal) | Reductive amination of ketones with a primary amine (`rxn_ketone-reductive-amination-primary`) | Aldehydes |

### Pyridine (2)

| Compound | Card | Group |
|---|---|---|
| 2-Hydroxybenzyl alcohol | Acylation of phenols with acyl halides (pyridine) (`rxn_phenol-acylation-acyl-halide`) | Alcohols |
| 4-Hydroxybenzyl alcohol | Acylation of phenols with acyl halides (pyridine) (`rxn_phenol-acylation-acyl-halide`) | Alcohols |

### Red phosphorus and HI (2)

| Compound | Card | Group |
|---|---|---|
| 2-Bromoethanol | Reduction of alcohols with HI / red P (`rxn_carbonyl-reduction-hi-alcohols`) | Haloalkanes |
| 2-Chloroethanol | Reduction of alcohols with HI / red P (`rxn_carbonyl-reduction-hi-alcohols`) | Haloalkanes |

### Bromine (1)

| Compound | Card | Group |
|---|---|---|
| Benzamide | Bromination of arenes (Br2, FeBr3) (`rxn_arene-bromination`) | Primary amides |

### Carboxylic acids (1)

| Compound | Card | Group |
|---|---|---|
| Benzoyl chloride | Friedel–Crafts acylation of arenes with carboxylic acids (H3PO4 or H2SO4) (`rxn_arene-acylation-acid`) | Acyl halides |

### Hydrogen bromide (1)

| Compound | Card | Group |
|---|---|---|
| But-3-yn-2-ol | Addition of HBr to terminal alkynes with a peroxide (anti-Markovnikov) (`rxn_alkyne-hbr-peroxide-addition`) | Alcohols |

### Hydrogen cyanide (1)

| Compound | Card | Group |
|---|---|---|
| Methylglyoxal (2-oxopropanal) | Addition of HCN to aldehydes and ketones (cyanohydrins) — ketones (`rxn_carbonyl-hcn-addition-ketones`) | Aldehydes |

### Secondary amines (1)

| Compound | Card | Group |
|---|---|---|
| Ethyl 3-oxobutanoate | Reductive amination of ketones with a secondary amine (`rxn_ketone-reductive-amination-secondary`) | Esters |

### Sodium borohydride in NaOH (1)

| Compound | Card | Group |
|---|---|---|
| Ethyl 3-oxobutanoate | Reduction of β-keto esters (`rxn_beta-keto-ester-reduction`) | Ketones |

### Thionyl chloride (1)

| Compound | Card | Group |
|---|---|---|
| 4-Oxo-4-phenylbutanoic acid | Ketones with thionyl chloride (gem-dichlorides) (`rxn_ketone-thionyl-chloride`) | Carboxylic acids |
