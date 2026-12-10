/**
 * The new inspector body (step 8.1 Part C; ADR-043): ONE layout for every kind, in the order a student reads it: the kind chip and title,
 * the hero, the lead, the key facts, the watch-out, where to go next, the connected cards, the chapters and the notes. The model decides
 * what each holds; this only draws it. Studio adds the closed "For authors" section after it (everything the old levels showed).
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import type { AnyRecord, Reaction, RecordRef } from '@/core/schema';
import { FullEquations } from './equation';
import { FamilyUsesSection } from './family-uses-section';
import { useInspectorEnv } from './env';
import { LinksSection } from './links-section';
import { NoReactionFacts } from './no-reaction-facts';
import { studyInspectorModel } from './model/study-model';
import { StudyHero } from './study-hero';
import { Chips, Connected, Disclosure, GoNext, Lead, WatchOuts, type GoNextAction } from './study-parts';
import { RecordMenu } from './record-menu';
import { StarButton } from './star-button';
import { RichText } from './rich-text';
import { knownReviewStatus, ReviewMark, STUDY_REVIEW_SENTENCE, useStudyChrome, type ReviewStatus } from '@/ui/study-chrome';
import styles from './study-inspector.module.css';

const InChapters = lazy(() => import('./in-chapters').then((module) => ({ default: module.InChapters })));

export interface StudyInspectorProps {
  readonly refOf: RecordRef;
  readonly record: AnyRecord;
  readonly authors: boolean;
  /** The back / forward buttons and the Studio buttons, drawn on the header line. */
  readonly headerExtras: ReactNode;
  readonly goNext: readonly GoNextAction[];
  readonly titleId: string;
  /** Studio only: lines about the author's view (place line, badges). */
  readonly authorLines: ReactNode;
  /** Studio: the body of "For authors" (the host of the layout makes it, so this file does not reach the views that load it). */
  readonly authorsPanel: ReactNode;
  /** True when the record was opened AT something (a mechanism variant): the author section starts open so the target is shown. */
  readonly authorsOpen: boolean;
}

export function StudyInspector(props: StudyInspectorProps) {
  const { ports, state, host } = useInspectorEnv();
  const [overflow, setOverflow] = useState<readonly GoNextAction[]>([]);
  const student = useStudyChrome().reviewMark === 'dot';
  const status: ReviewStatus | undefined = knownReviewStatus((props.record as { review?: { status?: unknown } }).review?.status);
  const model = useMemo(
    () => studyInspectorModel(props.refOf, { state, indexes: ports.indexes.current() }, props.authors ? 'studio' : 'study'),
    [props.refOf, state, ports, props.authors],
  );
  if (model === undefined) return null;
  return (
    <>
      <header className={styles.head}>
        <div className={styles.headText}>
          <div className={styles.chipRow}>
            <span className={styles.kindChip} {...(model.kindChip.tone === undefined ? {} : { 'data-tone': model.kindChip.tone })}>
              {model.kindChip.word}
            </span>
            <span className={styles.headAside} data-head-aside="">
              <ReviewMark status={status} />
              {host.stars === undefined ? null : <StarButton stars={host.stars} refOf={props.refOf} />}
              <RecordMenu refOf={props.refOf} name={model.title} kindWord={model.kindChip.word} extra={overflow} {...(host.report === undefined ? {} : { report: host.report })} />
            </span>
          </div>
          <h3 id={props.titleId} className={styles.titleText}>{model.title}</h3>
          {model.summary === undefined ? null : <p className={styles.summary} data-pane-summary="" data-sheet-full="">{model.summary}</p>}
          {!student || status !== 'review_required' ? null : <span className={styles.reviewLine}>{STUDY_REVIEW_SENTENCE}</span>}
        </div>
        {props.headerExtras}
      </header>
      {props.authorLines === null ? null : <div data-sheet-full="">{props.authorLines}</div>}
      <StudyHero hero={model.hero} />
      {props.refOf.kind === 'reaction' ? (
        <div data-sheet-full="">
          <FullEquations record={props.record as Reaction} />
        </div>
      ) : null}
      {model.lead === undefined ? null : <Lead source={model.lead.source} />}
      <Chips chips={model.facts} />
      <WatchOuts items={model.watchOut} />
      <NoReactionFacts target={props.refOf} />
      <GoNext actions={props.goNext} onOverflow={setOverflow} />
      <LinksSection familyId={props.refOf.id} links={model.links} />
      <Connected groups={model.connected} />
      {props.refOf.kind === 'species' ? <FamilyUsesSection speciesId={props.refOf.id} /> : null}
      <Suspense fallback={null}>
        <InChapters refOf={props.refOf} />
      </Suspense>
      {model.notes === undefined ? null : (
        <Disclosure title="Notes" full>
          <RichText source={model.notes} />
        </Disclosure>
      )}
      {!props.authors ? null : (
        <Disclosure title="For authors" full open={props.authorsOpen}>
          {props.authorsPanel}
        </Disclosure>
      )}
    </>
  );
}
