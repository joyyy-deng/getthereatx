import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams, useSearchParams, type To } from 'react-router-dom';
import { PageLoading } from '../components/ui';
import { Arrow, ArrowLeft } from '../components/ui/Arrow';
import { STRETCHED_LINK } from '../components/ui/styles';
import { PageLink } from '../components/ui/PageLink';
import type { Quiz, QuizMode, QuizModeId } from '../content/schema';
import { DirectoryEntryCard } from '../components/resources/DirectoryEntryCard';
import {
  getConnectCards,
  getEvents,
  getPageContent,
  getPosts,
  getQuiz,
  getResourceList,
  getResources,
  getShareImages,
  getWpDirectory,
} from '../data';
import { directoryEntries, quizItems } from '../lib/directoryItems';
import { pageHref } from '../lib/pageLinks';
import { asset } from '../lib/asset';
import { cx } from '../lib/cx';
import { scoreQuiz, type QuizAnswers } from '../lib/quiz';
import { useContent } from '../lib/useContent';
import { NotFound } from './NotFound';

// The commuter quiz (Figma "Commute quiz" 965:1645): seven questions, one answer each,
// then a result page per commute style at /resources/quiz/<result>?who=<answer 1>, so
// results can be shared. Answers are kept only while the quiz is open; every visit starts
// fresh. All wording is in content/quiz.json.
// Inside WordPress ([gtatx_quiz]) the quiz is one page: ?result=<id>&who=<answer 1>.

const QUIZ_PATH = '/resources/quiz';
/** Inside WordPress (the plugin set the page addresses)? */
const inWordPress = () => pageHref('/') !== null;

/** A result's address, keeping the person's "Who's getting around?" answer. */
function resultTo(id: string, who?: string): To {
  const q = who ? `who=${encodeURIComponent(who)}` : '';
  if (inWordPress()) return { search: `?result=${id}${q ? `&${q}` : ''}` };
  return `${QUIZ_PATH}/${id}${q ? `?${q}` : ''}`;
}
/** The first question again. */
const startTo = (): To => (inWordPress() ? { search: '' } : QUIZ_PATH);

const planLink = (quiz: Quiz, mode: QuizModeId) => `/plan?mode=${modeOf(quiz, mode).planMode}`;
const modeOf = (quiz: Quiz, id: QuizModeId) => quiz.modes.find((m) => m.id === id)!;
const eyebrow = 'm-0 text-[12px] uppercase leading-normal tracking-[0.117em] text-ink-soft';

/* ---------- Questions ---------- */

export function CommuteQuiz() {
  const quiz = useContent(getQuiz);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const navigate = useNavigate();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After Next or Back, start the new question at the top and move focus to it.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);

  if (!quiz) return <PageLoading />;
  const { labels, questions } = quiz;
  const question = questions[step]!;
  const last = step === questions.length - 1;
  const answered = !!answers[question.id];

  const go = (next: number) => {
    moved.current = true;
    setStep(next);
  };
  const advance = () => {
    if (!answered) return;
    if (last) navigate(resultTo(scoreQuiz(quiz, answers).id, answers[questions[0]!.id]));
    else go(step + 1);
  };

  const backClass =
    'flex min-h-[44px] w-fit items-center gap-2 text-[14px] font-bold leading-normal text-ink lg:mt-6 lg:min-h-0 lg:text-[16px]';

  return (
    // Phones: exactly one screen under the 56px nav, so Next always sits at the bottom without scrolling
    // (Joy, 2026-12-01). The answers share the space left; on a very short screen only they scroll.
    <section className="quiz-grid h-[calc(100dvh-56px)] gap-y-3 px-6 pb-4 pt-3 lg:h-auto lg:min-h-[calc(100svh-72px)] lg:gap-x-16 lg:gap-y-0 lg:p-16">
      {step === 0 ? (
        <PageLink to={labels.backFirst.to} className={cx(backClass, '[grid-area:back]')}>
          <ArrowLeft className="size-4" />
          {labels.backFirst.label}
        </PageLink>
      ) : (
        <button type="button" onClick={() => go(step - 1)} className={cx(backClass, '[grid-area:back]')}>
          <ArrowLeft className="size-4" />
          {labels.back}
        </button>
      )}

      <div aria-hidden="true" className="flex gap-1 [grid-area:progress] lg:gap-[6px]">
        {questions.map((q, i) => (
          <span
            key={q.id}
            className={cx('h-[6px] flex-1 transition-colors duration-500 ease-out', i <= step ? 'bg-navy' : 'bg-sky')}
          />
        ))}
      </div>

      <h1
        ref={titleRef}
        tabIndex={-1}
        className="m-0 text-[36px] font-bold leading-[0.98] tracking-[-0.04em] text-ink outline-none [grid-area:title] lg:mt-5 lg:text-[60px]"
      >
        {question.title}
      </h1>

      <fieldset className="-m-1 min-h-0 min-w-0 overflow-y-auto border-0 p-1 [grid-area:options] lg:m-0 lg:overflow-visible lg:p-0">
        <legend className="sr-only">{question.title}</legend>
        {/* Keyed by question so each new set of answers rises in. */}
        <div key={question.id} className="flex h-full flex-col gap-[6px] lg:grid lg:h-auto lg:grid-cols-2 lg:gap-3">
          {question.options.map((o, i) => {
            const on = answers[question.id] === o.id;
            return (
              <label
                key={o.id}
                style={{ '--rise-i': i } as CSSProperties}
                className={cx(
                  'quiz-rise flex max-h-[64px] min-h-[44px] flex-1 cursor-pointer items-center gap-3 px-5 py-2 transition-colors duration-hover ease-out lg:h-[88px] lg:max-h-none lg:flex-none lg:p-6',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                  on ? 'bg-navy text-white' : 'bg-mist text-ink hover:bg-sky',
                )}
              >
                <input
                  type="radio"
                  name={question.id}
                  value={o.id}
                  checked={on}
                  onChange={() => setAnswers((a) => ({ ...a, [question.id]: o.id }))}
                  className="sr-only"
                />
                <span className="min-w-0 flex-1 text-[18px] font-bold leading-[1.1] tracking-[-0.03em] lg:text-[22px]">
                  {o.label}
                </span>
                {on && (
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center bg-white text-navy">
                    <svg viewBox="0 0 16 16" fill="none" className="size-4">
                      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
                    </svg>
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={advance}
        disabled={!answered}
        className="flex min-h-[56px] w-full items-center justify-between gap-8 self-end bg-leaf px-5 text-[16px] font-bold leading-normal text-ink transition-opacity duration-hover disabled:cursor-not-allowed disabled:opacity-50 [grid-area:next] lg:w-fit lg:justify-self-end"
      >
        {last ? labels.finish : labels.next}
        <Arrow className="size-4" />
      </button>
    </section>
  );
}

/* ---------- Result ---------- */

/** The scene behind every critter: Austin's Capitol, towers, bridge, trees and sun (Figma "Frame 48", 1546:644).
    It fills its box and crops from the bottom up, so the ground always shows. */
function Scene() {
  return (
    <img
      src={asset('/images/quiz/hero-scene.svg')}
      alt=""
      aria-hidden="true"
      className="absolute inset-0 block size-full object-cover object-bottom"
    />
  );
}

/** The result picture: the scene with the animal in front. */
function ResultArt({ mode }: { mode: QuizMode }) {
  const { art } = mode;
  return (
    // --g sizes the animal: its Figma width is a share of 569px, the old skyline's width
    // (313 of 345 on phones, 569 of 688 on desktop).
    <div className="relative aspect-[345/300] w-full overflow-hidden [--g:90.72%] lg:aspect-[688/460] lg:[--g:82.7%]">
      <Scene />
      {/* Motion Lab "Idle bob" resting, "Bumpy ride" (squash and stretch over bumps, with speed lines) on
          hover, focus or tap (Joy, 2026-12-01: the critter you got should have more umph). The crew tiles
          below keep their own lift. */}
      <div
        key={mode.id}
        tabIndex={0}
        style={{ width: `calc(var(--g) * ${art.width / 569})` }}
        className="quiz-critter absolute bottom-0 left-1/2 -translate-x-1/2 outline-none"
      >
        <img
          src={asset(art.src)}
          alt={art.alt}
          width={art.width}
          height={art.height}
          className="quiz-art block h-auto w-full"
        />
      </div>
    </div>
  );
}

/** The quiz in WordPress: the questions, or a result when the address has ?result=. */
export function QuizTool() {
  const [params] = useSearchParams();
  const id = params.get('result');
  return id ? <CommuteQuizResult id={id} /> : <CommuteQuiz />;
}

export function CommuteQuizResult({ id }: { id?: string }) {
  const params = useParams();
  const [search] = useSearchParams();
  const slug = id ?? params.result;
  const data = useContent(async () => {
    const now = new Date();
    const [quiz, posts, list, pages, resources, cards, shareImages, occurrences, wp] = await Promise.all([
      getQuiz(),
      getPosts(),
      getResourceList(),
      getPageContent(),
      getResources(),
      getConnectCards(),
      getShareImages(),
      getEvents({ from: now, to: new Date(now.getTime() + 120 * 86_400_000) }),
      getWpDirectory(),
    ]);
    // The same items as the Resources directory (and the same post cards), from WordPress when it sent them.
    const items = directoryEntries({ list, copy: pages.resources, cards, resources, events: occurrences, posts, shareImages, wp });
    return { quiz, items };
  });

  // A new result (a crew tile, or Back) starts at the top. Inside WordPress only the query string changes.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug]);

  if (!data) return <PageLoading />;
  const { quiz, items } = data;
  const result = quiz.results.find((r) => r.id === slug);
  if (!result) return <NotFound />;
  // "Who's getting around?": the answer's id is in the address; its directory tag reorders the posts.
  const whoId = search.get('who') ?? undefined;
  const who = quiz.questions[0]?.options.find((o) => o.id === whoId)?.tag;
  const picks = quizItems(items, { picks: result.posts, tags: modeOf(quiz, result.mode).tags, who });
  const { labels } = quiz;
  const matches = new Set(result.matches);
  const section = 'flex flex-col gap-8 px-6 py-12 md:px-8 lg:gap-10 lg:px-16 lg:py-20 xl:px-32';
  const h2 = 'm-0 text-[32px] font-medium leading-[1.06] tracking-[-0.045em] text-ink lg:text-[42px]';
  const tag = 'bg-ink px-[10px] py-[5px] text-[11px] font-bold uppercase leading-normal tracking-[0.08em] text-white';

  return (
    <div key={result.id}>
      {/* Hero */}
      <section className="grid gap-6 px-6 pb-12 pt-8 md:px-8 lg:grid-cols-[minmax(0,560fr)_minmax(0,688fr)] lg:items-center lg:gap-16 lg:p-16">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <p className={eyebrow}>{labels.resultEyebrow}</p>
          <h1 className="m-0 text-[44px] font-bold leading-[0.98] tracking-[-0.04em] text-ink lg:text-[72px]">{result.name}</h1>
          <p className="m-0 text-[16px] leading-[1.4] text-ink-soft lg:text-[20px]">{result.blurb}</p>
          <div className="order-last flex flex-col gap-3 lg:order-none lg:flex-row lg:items-center lg:gap-4">
            <PageLink
              to={planLink(quiz, result.mode)}
              className="flex min-h-[53px] items-center justify-between gap-8 bg-leaf px-5 text-[16px] font-bold leading-normal text-ink"
            >
              {labels.plan}
              <Arrow className="size-4" />
            </PageLink>
            <Link
              to={startTo()}
              className="btn-slant flex min-h-[57px] items-center justify-center border-2 border-ink px-5 text-[16px] font-bold leading-normal text-ink"
            >
              {labels.retake}
            </Link>
          </div>
        </div>
        <ResultArt mode={modeOf(quiz, result.mode)} />
      </section>

      <div className="h-px bg-sky" />

      {/* Your best ways to get around */}
      <section aria-labelledby="quiz-best" className={section}>
        <h2 id="quiz-best" className={h2}>
          {labels.bestWays}
        </h2>
        {/* Regular post cards (Joy 2026-11-30): the posts picked for this style, else the newest with its
            "Ways of getting around" tags; posts for the person's "Who are you?" tag first (quizItems). */}
        <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
          {picks.map((item, i) => (
            <li key={item.id} className="relative flex">
              <DirectoryEntryCard item={item} featured />
              {i === 0 && <span className={cx(tag, 'pointer-events-none absolute left-4 top-4')}>{labels.bestMatch}</span>}
            </li>
          ))}
        </ul>
      </section>

      <div className="h-px bg-sky" />

      {/* Meet the whole crew */}
      <section aria-labelledby="quiz-crew" className={section}>
        <div className="flex flex-col gap-3">
          <h2 id="quiz-crew" className={h2}>
            {labels.crewTitle}
          </h2>
        </div>
        {/* --s scales the Figma desktop tile (150px tall) down for smaller screens. */}
        <ul className="m-0 grid list-none grid-cols-3 gap-x-2 gap-y-4 p-0 [--s:0.5815] md:grid-cols-5 md:gap-4 lg:[--s:0.75] xl:[--s:1]">
          {/* Everyone but your own style (Joy 2026-11-30). */}
          {quiz.modes.filter((m) => m.id !== result.mode).map((mode) => {
            const to = quiz.results.find((r) => r.mode === mode.id)!;
            const { crew } = mode;
            const px = (n: number) => `calc(${n}px * var(--s))`;
            return (
              <li key={mode.id} className="group relative flex flex-col gap-3">
                <div className="relative h-[calc(150px*var(--s))] overflow-hidden">
                  <Scene />
                  <img
                    src={asset(mode.art.src)}
                    alt=""
                    width={mode.art.width}
                    height={mode.art.height}
                    style={{ left: px(crew.left), top: px(crew.top), width: px(crew.width) }}
                    className="absolute h-auto max-w-none transition-transform duration-700 ease-[var(--ease-glide)] group-hover:-translate-y-1"
                  />
                  {matches.has(mode.id) && <span className={cx(tag, 'absolute right-2 top-2')}>{labels.match}</span>}
                </div>
                <div className="flex flex-col gap-[2px] leading-normal">
                  <Link
                    to={resultTo(to.id, whoId)}
                    aria-label={`${mode.label}: ${to.name}`}
                    className={cx('text-[18px] font-bold tracking-[-0.02em] text-ink', STRETCHED_LINK)}
                  >
                    <span className="u-draw">{mode.label}</span>
                  </Link>
                  <span className="text-[13px] text-ink-soft">{mode.sub}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
