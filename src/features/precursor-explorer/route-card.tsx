/**
 * One route (step 7.2a D4, D5): a found one or a stored one drawn the same way, read-only. A heading ("3 steps from Ethanol", with the
 * stored route's name first), then numbered steps: "1. Ethanol → Ethanal", the reaction (a link to the inspector), the text on the arrow,
 * the step's warnings in words and "Show the reaction", which expands that step's card. Nothing here edits or saves a route.
 */
import { useState, type ReactNode } from 'react';
import { Runs } from '@/render/equation';
import { partsToRuns } from '@/render/scene';
import { RingDirection } from '@/ui/ring-direction';
import type { PrecursorPorts } from './contracts';
import type { SubstanceChoice } from '@/ui/state';
import type { RouteView, StepView } from './model';
import styles from './precursors-view.module.css';

type StepPorts = Pick<PrecursorPorts, 'select' | 'renderCard' | 'whereOnRing'>;

function Step(props: { readonly step: StepView; readonly ports: StepPorts; readonly selected: string | null; readonly onContinue?: ((choice: SubstanceChoice) => void) | undefined }) {
  const { step, ports } = props;
  const { whereOnRing } = ports;
  const [open, setOpen] = useState(false);
  return (
    <li className={styles.step} data-step={step.n}>
      <span className={styles.stepLine} data-line="title">{`${step.n}. ${step.from} → ${step.to}`}</span>
      <span className={styles.stepReaction} data-line="reaction">
        <button type="button" className={styles.link} onClick={() => ports.select(step.reactionId)}>
          {step.reactionName}
        </button>
        <button type="button" className={styles.showCard} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          Show the reaction
        </button>
      </span>
      {step.arrowAbove.length + step.arrowBelow.length === 0 ? null : (
        <span className={styles.arrow} data-line="conditions">
          <Runs runs={partsToRuns(step.arrowAbove)} />
          {step.arrowAbove.length > 0 && step.arrowBelow.length > 0 ? '; ' : null}
          <Runs runs={partsToRuns(step.arrowBelow)} />
        </span>
      )}
      {step.continueFrom === undefined || props.onContinue === undefined ? null : (
        <span className={styles.stepReaction} data-line="continue">
          <button type="button" className={styles.showCard} onClick={() => props.onContinue?.(step.continueFrom as SubstanceChoice)}>
            {`Continue from ${step.from}`}
          </button>
        </span>
      )}
      {step.limitations === undefined ? null : <span className={styles.warning} data-line="limitations">{`Limits: ${step.limitations}`}</span>}
      {step.warnings.map((words) => (
        <span key={words} className={styles.warning}>
          {words}
        </span>
      ))}
      {whereOnRing === undefined || step.carriedId === undefined ? null : <RingDirection askedFor={`${step.reactionId}|${step.carriedId}`} asOf={step} load={() => whereOnRing(step.reactionId, step.carriedId as string)} />}
      {open ? <div className={styles.stepCard}>{ports.renderCard({ reactionId: step.reactionId, selected: props.selected === step.reactionId, onSelect: ports.select, fallback: (reason): ReactNode => <p className={styles.muted}>{reason}</p> })}</div> : null}
    </li>
  );
}

export function RouteCard(props: {
  readonly route: RouteView;
  readonly ports: StepPorts;
  readonly selected: string | null;
  /** A found route: "Save as route" (Studio only; absent otherwise). */
  readonly onSave?: (() => void) | undefined;
  /** A found route that equals a saved one: "Saved as <name>", a link to it. */
  readonly savedAs?: { readonly name: string; readonly open: () => void } | undefined;
  /** A found route (step C6): a new search from the starting compound of a 5-step route. */
  readonly onContinue?: ((choice: SubstanceChoice) => void) | undefined;
}) {
  const { route } = props;
  return (
    <li className={styles.route} data-route={route.key}>
      <h4 className={styles.routeName} tabIndex={-1}>{route.name ?? route.heading}</h4>
      {route.name === undefined ? null : <p className={styles.routeHeading}>{route.heading}</p>}
      {props.savedAs !== undefined ? (
        <p className={styles.savedAs}>
          {'Saved as '}
          <button type="button" className={styles.link} onClick={props.savedAs.open}>
            {props.savedAs.name}
          </button>
        </p>
      ) : props.onSave !== undefined ? (
        <p className={styles.savedAs}>
          <button type="button" onClick={props.onSave}>
            Save as route
          </button>
        </p>
      ) : null}
      <ol className={styles.steps} aria-label={route.name === undefined ? 'Steps' : `Steps of ${route.name}`}>
        {route.steps.map((step) => (
          <Step key={step.n} step={step} ports={props.ports} selected={props.selected} onContinue={props.onContinue} />
        ))}
      </ol>
    </li>
  );
}
