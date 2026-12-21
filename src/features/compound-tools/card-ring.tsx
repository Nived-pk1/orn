/**
 * "Where it goes on the ring" under this page's answers (step 9.13): for each card named, the ring answer for the compound it was judged for.
 * A card the rule table does not speak about shows nothing. The app decides; this only asks.
 */
import type { Reaction } from '@/core/schema';
import { RingDirection } from '@/ui/ring-direction';
import type { ToolsPorts } from './contracts';
import type { World } from './use-world';

export function CardRing(props: { readonly ports: ToolsPorts; readonly world: World; readonly compoundId: string; readonly reactionIds: readonly string[]; readonly named?: boolean }) {
  const { ports, world, compoundId } = props;
  const ask = ports.whereOnRing;
  if (ask === undefined) return null;
  return (
    <>
      {[...new Set(props.reactionIds)].map((reactionId) => {
        const name = (world.ctx.state.records.reaction[reactionId as never] as Reaction | undefined)?.name;
        return <RingDirection key={`${reactionId}|${compoundId}`} askedFor={`${reactionId}|${compoundId}`} asOf={world.ctx.state} load={() => ask(world.ctx, reactionId, compoundId)} {...(props.named === true && name !== undefined ? { of: name } : {})} />;
      })}
    </>
  );
}
