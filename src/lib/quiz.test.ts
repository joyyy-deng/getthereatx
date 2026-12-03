import { describe, expect, it } from 'vitest';
import quizJson from '../content/quiz.json';
import postsJson from '../content/posts.json';
import { Quiz } from '../content/schema';
import { happeningItems, newToThisItems, quizItems, type DirectoryItem } from './directoryItems';
import { scoreQuiz, type QuizAnswers } from './quiz';

const quiz = Quiz.parse(quizJson);

/** Answers by option label, in question order. */
function answer(...labels: string[]): QuizAnswers {
  return Object.fromEntries(
    quiz.questions.map((q, i) => {
      const option = q.options.find((o) => o.label === labels[i]);
      if (!option) throw new Error(`no option "${labels[i]}" in ${q.id}`);
      return [q.id, option.id];
    }),
  );
}

describe('scoreQuiz', () => {
  it("gives each result when every answer is one of that result's", () => {
    const cases: [string, string[]][] = [
      ['shade-hopper', ['Student', 'Under a mile', 'Shade-hop on foot', 'Just me', 'Staying active', 'Sidewalks and trails', 'Slow and scenic']],
      ['breeze-chaser', ['Student', '1–3 miles', 'Pedal through it', 'Just me', 'Staying active', 'Bike lanes are fine', 'Quick and breezy']],
      ['window-seat-pro', ['Visitor', '10+ miles', 'AC, please', 'Just me', 'Chilling out', 'Let someone else drive', 'Kick back and relax']],
      ['curb-cruiser', ['Student', '1–3 miles', 'Scoot or roll', 'Just me', 'Getting there fast', "I'm cool anywhere", 'Quick and breezy']],
      ['sidewalk-surfer', ['Student', 'Under a mile', 'Scoot or roll', 'Just me', 'Having fun', 'Sidewalks and trails', 'Rolling in style']],
      ['co-pilot', ['Family', '3–10 miles', 'Bring the crew', 'Kids in tow', 'Going together', 'Let someone else drive', 'Chatty and together']],
    ];
    for (const [id, labels] of cases) expect(scoreQuiz(quiz, answer(...labels)).id).toBe(id);
  });

  it('breaks a tie with the later answers', () => {
    // Shade Hopper and Breeze Chaser tie 4–4; the last answer, "Slow and scenic", is a Shade Hopper one.
    const a = answer('Student', 'Under a mile', 'Pedal through it', 'Just me', 'Staying active', 'Bike lanes are fine', 'Slow and scenic');
    expect(scoreQuiz(quiz, a).id).toBe('shade-hopper');
  });

  it('every result can be reached', () => {
    const reached = new Set<string>();
    const walk = (i: number, a: QuizAnswers) => {
      if (i === quiz.questions.length) return void reached.add(scoreQuiz(quiz, a).id);
      const q = quiz.questions[i]!;
      // Question 1 never votes, so one option is enough there.
      for (const o of i === 0 ? q.options.slice(0, 1) : q.options) walk(i + 1, { ...a, [q.id]: o.id });
    };
    walk(0, {});
    expect([...reached].sort()).toEqual(quiz.results.map((r) => r.id).sort());
  });

  it("every picked post exists, is published and has not expired", () => {
    const live = new Set(
      postsJson
        .filter((p) => p.status === 'published' && !('expiresAt' in p && p.expiresAt && new Date(p.expiresAt as string) < new Date()))
        .map((p) => `post:${p.id}`),
    );
    for (const r of quiz.results) for (const id of r.posts) expect(live.has(id), `${r.id} → ${id}`).toBe(true);
  });
});

describe('quizItems (which posts a result shows)', () => {
  const post = (id: string, tags: string[]): DirectoryItem => ({ id: `post:${id}`, tags, tagLabels: [], title: id });
  // Newest first, as directory lists are.
  const items = [
    post('new-bike', ['Biking', 'Howtos/guides']),
    post('new-guide', ['Howtos/guides']),
    post('student-bike', ['Biking', 'Students']),
    post('old-bike', ['Biking']),
    { id: 'list:site', tags: ['Biking'], tagLabels: [], title: 'A website' },
  ];

  it('shows the picked posts, in order', () => {
    expect(quizItems(items, { picks: ['post:old-bike', 'post:new-guide'], tags: ['Biking'] }).map((i) => i.id)).toEqual(['post:old-bike', 'post:new-guide']);
  });
  it('falls back to the newest posts with the style\'s tags (never websites)', () => {
    expect(quizItems(items, { picks: [], tags: ['Biking'] }).map((i) => i.id)).toEqual(['post:new-bike', 'post:student-bike', 'post:old-bike']);
  });
  it('then to the newest How-tos / guides', () => {
    expect(quizItems(items, { picks: [], tags: ['Walking'] }).map((i) => i.id)).toEqual(['post:new-bike', 'post:new-guide']);
  });
  it('puts posts with the person\'s "Who are you?" tag first', () => {
    expect(quizItems(items, { picks: [], tags: ['Biking'], who: 'Students' }).map((i) => i.id)).toEqual(['post:student-bike', 'post:new-bike', 'post:old-bike']);
  });
  it('brings in posts for the person\'s group even when the style picked others', () => {
    const more = [...items, post('family-bike', ['Biking', 'Families/youth']), post('family-school', ['Families/youth'])];
    expect(quizItems(more, { picks: ['post:old-bike'], tags: ['Biking'], who: 'Families/youth' }).map((i) => i.id)).toEqual(['post:family-bike', 'post:family-school', 'post:old-bike']);
  });
  it('adds at most one group post that is off the style', () => {
    const more = [...items, post('family-a', ['Families/youth']), post('family-b', ['Families/youth'])];
    expect(quizItems(more, { picks: [], tags: ['Biking'], who: 'Families/youth' }).map((i) => i.id)).toEqual(['post:family-a', 'post:new-bike', 'post:student-bike']);
  });
  it('drops picks that are missing and falls back when none are left', () => {
    expect(quizItems(items, { picks: ['post:deleted'], tags: ['Biking'] })[0]?.id).toBe('post:new-bike');
  });
});

describe('Home fallbacks', () => {
  const item = (id: string, tags: string[], photo?: string): DirectoryItem => ({ id, tags, tagLabels: [], title: id, photo });
  it('"New to this?" falls back to the newest How-tos / guides posts', () => {
    const items = [item('post:a', ['Howtos/guides']), item('list:b', ['Howtos/guides']), item('post:c', ['Biking']), item('post:d', ['Howtos/guides'])];
    expect(newToThisItems(items, [], 5).map((r) => r.item.id)).toEqual(['post:a', 'post:d']);
  });
  it('"See what\'s going on" falls back to posts tagged Happening in Austin, then any such item', () => {
    const withPost = [item('event:x', ['HappeninginAustin'], 'x.jpg'), item('post:y', ['HappeninginAustin'], 'y.jpg')];
    expect(happeningItems(withPost, []).map((i) => i.id)).toEqual(['post:y']);
    const noPost = [item('event:x', ['HappeninginAustin'], 'x.jpg'), item('post:z', ['HappeninginAustin'])];
    expect(happeningItems(noPost, []).map((i) => i.id)).toEqual(['event:x']);
  });
});
