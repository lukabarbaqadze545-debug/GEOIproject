/**
 * Rendering tests for the topic lesson panel.
 *
 * The panel is deliberately dumb — it renders whatever `@/domain/lessons`
 * hands it — so these cover the parts that carry actual behaviour: the eight
 * sections all appearing, the hint staying hidden until asked for, and related
 * problems coming from the user's own records rather than from lesson content.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TopicLessonPanel } from './TopicLessonPanel';
import { lessonForName } from '@/domain/lessons';
import { makeProblem } from '@/domain/factories';
import type { Problem } from '@/domain/types';

const loops = lessonForName('ციკლები')!;

function renderPanel(problems: Problem[] = []) {
  return render(
    <MemoryRouter>
      <TopicLessonPanel lesson={loops} problems={problems} />
    </MemoryRouter>,
  );
}

describe('lesson sections', () => {
  it('renders every section heading', () => {
    renderPanel();

    expect(screen.getByText('რას ნიშნავს')).toBeInTheDocument();
    expect(screen.getByText('როდის ვიყენებთ')).toBeInTheDocument();
    expect(screen.getByText('სინტაქსი და ძირითადი მოქმედებები')).toBeInTheDocument();
    expect(screen.getByText('მარტივი მაგალითი')).toBeInTheDocument();
    expect(screen.getByText('ოლიმპიადის მაგალითი')).toBeInTheDocument();
    expect(screen.getByText('ხშირი შეცდომები')).toBeInTheDocument();
    expect(screen.getByText('პატარა სავარჯიშო')).toBeInTheDocument();
    expect(screen.getByText(/დაკავშირებული ამოცანები/)).toBeInTheDocument();
  });

  it('shows the concept text and the worked examples', () => {
    renderPanel();

    expect(screen.getByText(loops.concept)).toBeInTheDocument();
    expect(screen.getByText(loops.basicExample.title)).toBeInTheDocument();
    expect(screen.getByText(loops.competitiveExample!.title)).toBeInTheDocument();
  });

  it('renders each common mistake with its fix', () => {
    renderPanel();

    for (const item of loops.commonMistakes) {
      expect(screen.getByText(item.mistake)).toBeInTheDocument();
      expect(screen.getByText(item.fix)).toBeInTheDocument();
    }
  });

  it('renders code samples inside a scrollable block', () => {
    const { container } = renderPanel();
    const blocks = container.querySelectorAll('pre code');

    expect(blocks.length).toBeGreaterThan(0);
    // Wide code must scroll inside its own container, never widen the page.
    expect(container.querySelectorAll('.overflow-x-auto').length).toBeGreaterThan(0);
  });
});

describe('mini challenge hint', () => {
  it('hides the hint until it is requested', () => {
    renderPanel();

    expect(screen.getByText(loops.miniChallenge!.prompt)).toBeInTheDocument();
    expect(screen.queryByText(loops.miniChallenge!.hint)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'მინიშნების ნახვა' })).toBeInTheDocument();
  });

  it('reveals the hint on click', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'მინიშნების ნახვა' }));

    expect(screen.getByText(loops.miniChallenge!.hint)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'მინიშნების ნახვა' })).not.toBeInTheDocument();
  });
});

describe('related problems', () => {
  it('shows an empty state when the topic has none', () => {
    renderPanel();
    expect(screen.getByText(/ამ თემაზე ჯერ არცერთი ამოცანა/)).toBeInTheDocument();
  });

  it('lists the problems it is given, with their result', () => {
    const problems = [
      makeProblem({
        title: 'Repetitions',
        source: 'CSES',
        dateAttempted: '2026-08-20',
        result: 'solved_independently',
      }),
      makeProblem({
        title: 'Missing Number',
        source: 'CSES',
        dateAttempted: '2026-08-21',
        result: 'unsolved',
      }),
    ];

    renderPanel(problems);

    expect(screen.getByText('Repetitions')).toBeInTheDocument();
    expect(screen.getByText('Missing Number')).toBeInTheDocument();
    expect(screen.getByText('დამოუკიდებლად ამოხსნილი')).toBeInTheDocument();
    expect(screen.getByText('ამოუხსნელი')).toBeInTheDocument();
    expect(screen.getByText('დაკავშირებული ამოცანები (2)')).toBeInTheDocument();
    expect(screen.queryByText(/ამ თემაზე ჯერ არცერთი ამოცანა/)).not.toBeInTheDocument();
  });

  it('links out to a problem that has a url', () => {
    renderPanel([
      makeProblem({ title: 'Weird Algorithm', url: 'https://cses.fi/problemset/task/1068' }),
    ]);

    expect(screen.getByRole('link', { name: 'Weird Algorithm' })).toHaveAttribute(
      'href',
      'https://cses.fi/problemset/task/1068',
    );
  });
});
