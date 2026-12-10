/** "General reactions that may make X" (step 9.3e), under the direct list: the reactions written for a family X belongs to. */
import { useMemo } from 'react';
import { compactEquationOf, familyMakes, quietGroups, reactionCard, type ProjectionContext } from '@/core/graph';
import type { RecordRef } from '@/core/schema';
import type { StartChoice, SubstanceChoice } from '@/ui/state';
import { FamilyUsesView } from '@/ui/family-uses';
import { useStudyChrome } from '@/ui/study-chrome';

export function FamilyBlock(props: {
  readonly ctx: ProjectionContext;
  readonly target: SubstanceChoice;
  readonly targetName: string;
  readonly startFrom: readonly StartChoice[];
  readonly onSelect: (reactionId: string) => void;
}) {
  const { ctx, target, startFrom } = props;
  const { exclusiveWord } = useStudyChrome();
  const uses = useMemo(() => familyMakes(ctx, target as RecordRef, startFrom as readonly RecordRef[]), [ctx, target, startFrom]);
  const lineOf = (reactionId: string): string => {
    const card = reactionCard(ctx, reactionId);
    return 'missing' in card ? '' : compactEquationOf(exclusiveWord ? card.groups : quietGroups(card.groups));
  };
  return <FamilyUsesView heading={`General reactions that may make ${props.targetName}`} level={3} uses={uses} lineOf={lineOf} onOpen={props.onSelect} />;
}
