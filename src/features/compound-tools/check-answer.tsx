/**
 * Check my answer (F1): the student's route one step at a time: a compound, the reagents they list, the compound they say it makes. Each step
 * is judged by route search's own code (`judgeAnswer`): it works, it works for the family only, it does not (with the data's reason), or the
 * reagents do something else (what they do). Words are the data's; a step the data cannot judge says so and never passes by default.
 */
import { useMemo, useState } from 'react';
import { DEFAULT_ROUTE_LIMITS, DEFAULT_ROUTE_MAX_ROUTES, judgeAnswer, routeStepWords, type AnswerStep, type RouteSearchResult, type StepKind } from '@/core/graph';
import type { RecordRef } from '@/core/schema';
import { CardRing } from './card-ring';
import { CompoundInput } from './compound-input';
import type { ToolsPorts } from './contracts';
import { PickSearch } from './pick-search';
import { CHECKING_WORDS, useWorld, type World } from './use-world';
import styles from './tools.module.css';

const KIND_WORDS: Readonly<Record<StepKind, string>> = {
  works: 'This step works.',
  family_only: "The data shows this step for the family, not for this compound; it is not checked further.",
  does_not_work: 'This step does not work.',
  something_else: 'These reagents do something else here.',
  not_in_data: 'Not in ORN\'s data.',
};

function RouteLines(props: { readonly result: RouteSearchResult; readonly ports: ToolsPorts; readonly world: World; readonly onSelect: (id: string) => void }) {
  const { ctx, describe } = props.world;
  const route = props.result.routes[0];
  if (route === undefined) return <p className={styles.notice}>The data has no route from this compound to that one within five steps.</p>;
  const said = route.steps.map((step) => routeStepWords(ctx, step));
  const clean = said.every((words) => words.length === 0);
  return (
    <ol className={styles.list} aria-label={clean ? 'A correct route' : 'A possible route, not fully checked'}>
      {route.steps.map((step, k) => (
        <li key={k} className={styles.card}>
          <span>
            {describe(step.carriedIn)} → {describe(step.carriedOut)}
          </span>
          <button type="button" className={styles.cardName} onClick={() => props.onSelect(step.reactionId)}>
            Open the card
          </button>
          {step.carriedIn.kind === 'species' ? <CardRing ports={props.ports} world={props.world} compoundId={step.carriedIn.id} reactionIds={[step.reactionId]} /> : null}
          {(said[k] ?? []).map((words) => (
            <span key={words} className={styles.words}>
              {words}
            </span>
          ))}
        </li>
      ))}
    </ol>
  );
}

interface Row {
  readonly reagents: readonly { readonly ref: RecordRef; readonly title: string }[];
}

export function CheckAnswer(props: { readonly ports: ToolsPorts }) {
  const { ports } = props;
  const [texts, setTexts] = useState<readonly string[]>(['', '']);
  const [rows, setRows] = useState<readonly Row[]>([{ reagents: [] }]);
  const world = useWorld(ports, texts);
  // a route answers ONE question (this start, this target): it is kept with that question and shown only while the step still asks it
  type Held = { readonly key: string } & ({ readonly state: 'running' } | { readonly state: 'failed'; readonly message: string } | { readonly state: 'done'; readonly result: RouteSearchResult });
  const [routes, setRoutes] = useState<Readonly<Record<number, Held>>>({});
  const askedOf = (i: number): string | undefined => {
    const from = world.slots[2 * i];
    const to = world.slots[2 * i + 1];
    return from?.state === 'ready' && to?.state === 'ready' && !from.typed && !to.typed ? `${from.ref.id}|${to.ref.id}` : undefined;
  };
  const routeOf = (i: number): Held | undefined => (routes[i]?.key === askedOf(i) ? routes[i] : undefined);
  const showRoute = (i: number): void => {
    const from = world.slots[2 * i];
    const to = world.slots[2 * i + 1];
    const key = askedOf(i);
    if (ports.findRoutes === undefined || from?.state !== 'ready' || to?.state !== 'ready' || key === undefined) return;
    setRoutes((held) => ({ ...held, [i]: { key, state: 'running' } }));
    void ports.findRoutes({ target: to.ref as never, startFrom: [from.ref as never], maxSteps: 5, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_ROUTE_LIMITS }).then((answer) => setRoutes((held) => ({ ...held, [i]: answer.ok ? { key, state: 'done', result: answer.result } : { key, state: 'failed', message: answer.message } })));
  };
  const judged = useMemo(() => {
    const steps: AnswerStep[] = [];
    const at: number[] = [];
    rows.forEach((row, i) => {
      const from = world.slots[2 * i];
      const to = world.slots[2 * i + 1];
      if (from?.state === 'ready' && to?.state === 'ready') {
        steps.push({ from: from.ref, reagents: row.reagents.map((one) => one.ref), to: to.ref });
        at.push(i);
      }
    });
    // no verdict while the chemistry facts are awaited, or when they did not come
    const verdicts = world.status === 'ready' ? judgeAnswer(world.ctx, steps) : [];
    return new Map(verdicts.map((verdict) => [at[verdict.index] as number, verdict]));
  }, [world, rows]);
  const setText = (at: number) => (text: string) => setTexts((held) => held.map((one, i) => (i === at ? text : one)));
  const addStep = (): void => {
    const last = texts[2 * rows.length - 1] ?? '';
    setTexts((held) => [...held, last, '']);
    setRows((held) => [...held, { reagents: [] }]);
  };
  const removeLast = (): void => {
    setTexts((held) => held.slice(0, -2));
    setRows((held) => held.slice(0, -1));
  };
  return (
    <div className={styles.section}>
      <p className={styles.muted}>Write each step of your answer. Nothing is saved.</p>
      {world.status === 'checking' && world.slots.some((slot) => slot.state === 'ready') ? <p className={styles.muted} role="status">{CHECKING_WORDS}</p> : null}
      {world.notes.map((note) => (
        <p key={note} className={styles.notice}>
          {note}
        </p>
      ))}
      {rows.map((row, i) => {
        const verdict = judged.get(i);
        return (
          <section key={i} className={styles.step} aria-label={`Step ${i + 1}`}>
            <h3 className={styles.title}>Step {i + 1}</h3>
            <CompoundInput ports={ports} label={`Step ${i + 1}: starts with`} text={texts[2 * i] ?? ''} slot={world.slots[2 * i] ?? { state: 'empty' }} onCommit={setText(2 * i)} />
            <PickSearch ports={ports} label={`Step ${i + 1}: add a reagent`} reagents onPick={(ref, title) => setRows((held) => held.map((one, at) => (at === i ? { reagents: [...one.reagents, { ref, title }] } : one)))} />
            <ul className={styles.list} aria-label={`Step ${i + 1}: reagents you listed`}>
              {row.reagents.map((one, at) => (
                <li key={`${one.ref.id}-${at}`} className={styles.row}>
                  <span>{one.title}</span>
                  <button type="button" aria-label={`Remove ${one.title}`} onClick={() => setRows((held) => held.map((r, j) => (j === i ? { reagents: r.reagents.filter((_, k) => k !== at) } : r)))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <CompoundInput ports={ports} label={`Step ${i + 1}: makes`} text={texts[2 * i + 1] ?? ''} slot={world.slots[2 * i + 1] ?? { state: 'empty' }} onCommit={setText(2 * i + 1)} />
            {verdict === undefined ? null : (
              <div role="status" aria-label={`Step ${i + 1}: result`}>
                <p className={styles.verdict}>{KIND_WORDS[verdict.kind]}</p>
                {verdict.name === undefined ? null : (
                  <p className={styles.words}>
                    Card:{' '}
                    <button type="button" className={styles.cardName} onClick={() => verdict.reactionId !== undefined && ports.select(verdict.reactionId)}>
                      {verdict.name}
                    </button>
                  </p>
                )}
                {(verdict.kind === 'works' || verdict.kind === 'family_only') && verdict.reactionId !== undefined && world.slots[2 * i]?.state === 'ready' ? (
                  <CardRing ports={ports} world={world} compoundId={(world.slots[2 * i] as { ref: RecordRef }).ref.id} reactionIds={[verdict.reactionId]} />
                ) : null}
                {verdict.words.map((word, k) => (
                  <p key={k} className={styles.words}>
                    {word}
                  </p>
                ))}
                {verdict.instead.length === 0 ? null : (
                  <>
                    <p className={styles.words}>With these reagents the data says instead:</p>
                    <ul className={styles.list}>
                      {verdict.instead.map((card) => (
                        <li key={card.reactionId} className={styles.words}>
                          <button type="button" className={styles.cardName} onClick={() => ports.select(card.reactionId)}>
                            {card.name}
                          </button>
                          {card.products.length === 0 ? '' : `: makes ${card.products.join(' and ')}`}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {verdict.kind === 'works' || ports.findRoutes === undefined || askedOf(i) === undefined ? null : (
                  <p className={styles.row}>
                    <button type="button" onClick={() => showRoute(i)} disabled={routeOf(i)?.state === 'running'}>
                      Look for a route
                    </button>
                  </p>
                )}
                {routeOf(i)?.state === 'failed' ? <p className={styles.notice}>The route search did not answer: {(routeOf(i) as { message: string }).message}</p> : null}
                {routeOf(i)?.state === 'done' ? <RouteLines result={(routeOf(i) as { result: RouteSearchResult }).result} ports={ports} world={world} onSelect={ports.select} /> : null}
              </div>
            )}
          </section>
        );
      })}
      <div className={styles.row}>
        <button type="button" onClick={addStep}>
          Add the next step
        </button>
        {rows.length > 1 ? (
          <button type="button" onClick={removeLast}>
            Remove the last step
          </button>
        ) : null}
      </div>
    </div>
  );
}
