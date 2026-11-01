import type { SessionState } from '../core/types';
import {
  aggregateWeeks,
  parseDateKey,
  sortDays,
  type StatisticsWeek,
} from '../domain/statistics/statistics';
import {
  statisticsBackLabel,
  statisticsChartAriaLabel,
  statisticsClearCancelLabel,
  statisticsClearConfirmLabel,
  statisticsClearLabel,
  statisticsCorrectBarLabel,
  statisticsEmptyText,
  statisticsTitle,
  statisticsTotalBarLabel,
  statisticsWeekAriaLabel,
  statisticsWeekShortLabel,
} from './texts';

/** Render contract of the statistics partial view (REQ-067/068/070). */
export interface StatisticsViewContract {
  render(session: SessionState): void;
}

export interface StatisticsViewDependencies {
  readonly sectionElement: HTMLElement;
  readonly titleElement: HTMLElement;
  readonly backButtonElement: HTMLButtonElement;
  readonly clearButtonElement: HTMLButtonElement;
  readonly confirmElement: HTMLElement;
  readonly confirmButtonElement: HTMLButtonElement;
  readonly cancelButtonElement: HTMLButtonElement;
  readonly legendCorrectTextElement: HTMLElement;
  readonly legendTotalTextElement: HTMLElement;
  readonly chartElement: HTMLElement;
  readonly emptyElement: HTMLElement;
  /** Late-bound handlers; read at event time by the composition root (§3.3). */
  readonly handlers: {
    onStatisticsBack(): void;
    onStatisticsClearRequested(): void;
    onStatisticsClearConfirmed(): void;
    onStatisticsClearCancelled(): void;
  };
}

/** Compact numeric de-DE formatter, hoisted (the locale already adds the dot). */
const WEEK_RANGE_FORMAT = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'numeric',
});

/** Compact German week range like „26.10.–1.11.2026" (or across years). */
function weekRangeLabel(firstDateKey: string, lastDateKey: string): string {
  const short = (dateKey: string, withYear: boolean): string => {
    const date = parseDateKey(dateKey);
    // Locale-proof: de-DE already renders a trailing dot; strip it so the
    // year separator stays exactly one dot („26.10.2026", not „26.10..2026").
    const text = WEEK_RANGE_FORMAT.format(date).replace(/\.$/, '');
    return withYear ? `${text}.${date.getFullYear()}` : `${text}.`;
  };
  if (firstDateKey === lastDateKey) {
    return short(firstDateKey, true); // one-day week at the window edge
  }
  const sameYear =
    parseDateKey(firstDateKey).getFullYear() === parseDateKey(lastDateKey).getFullYear();
  return `${short(firstDateKey, !sameYear)}–${short(lastDateKey, true)}`;
}

/**
 * Statistics view (design.md §9.5): a section of the same app (E11 — no
 * popup), rendered purely from the session state (DD-4). Shows the bar chart
 * per calendar day (two bars: "richtig erkannt" and "insgesamt", ascending,
 * no chart library — DOM only, E12), the German empty state (F7) and the
 * inline delete confirmation derived from `statisticsClearPending` (DD-14).
 */
export class StatisticsView implements StatisticsViewContract {
  private readonly sectionElement: HTMLElement;
  private readonly confirmElement: HTMLElement;
  private readonly chartElement: HTMLElement;
  private readonly emptyElement: HTMLElement;
  private readonly handlers: StatisticsViewDependencies['handlers'];

  /** @param dependencies statistics section elements and late-bound handlers */
  constructor(dependencies: StatisticsViewDependencies) {
    this.sectionElement = dependencies.sectionElement;
    this.confirmElement = dependencies.confirmElement;
    this.chartElement = dependencies.chartElement;
    this.emptyElement = dependencies.emptyElement;
    this.handlers = dependencies.handlers;
    dependencies.titleElement.textContent = statisticsTitle;
    dependencies.backButtonElement.textContent = statisticsBackLabel;
    dependencies.clearButtonElement.textContent = statisticsClearLabel;
    dependencies.confirmButtonElement.textContent = statisticsClearConfirmLabel;
    dependencies.cancelButtonElement.textContent = statisticsClearCancelLabel;
    dependencies.emptyElement.textContent = statisticsEmptyText; // REQ-068 AC4 (F7)
    dependencies.legendCorrectTextElement.textContent = statisticsCorrectBarLabel; // D3: visible legend
    dependencies.legendTotalTextElement.textContent = statisticsTotalBarLabel;
    dependencies.chartElement.setAttribute('aria-label', statisticsChartAriaLabel);
    this.sectionElement.setAttribute('aria-label', statisticsTitle);
    dependencies.backButtonElement.addEventListener('click', () => {
      this.handlers.onStatisticsBack();
    });
    dependencies.clearButtonElement.addEventListener('click', () => {
      this.handlers.onStatisticsClearRequested();
    });
    dependencies.confirmButtonElement.addEventListener('click', () => {
      this.handlers.onStatisticsClearConfirmed();
    });
    dependencies.cancelButtonElement.addEventListener('click', () => {
      this.handlers.onStatisticsClearCancelled();
    });
  }

  render(session: SessionState): void {
    this.sectionElement.hidden = !session.statisticsVisible;
    if (!session.statisticsVisible) {
      return;
    }
    this.confirmElement.hidden = !session.statisticsClearPending; // DD-14 inline confirm
    // Weeks aggregate the windowed, ascending days; weeks without data never
    // become phantom bars (REQ-068 AC2 analogue, Nutzerwunsch: Wochenansicht).
    const weeks = aggregateWeeks(sortDays(session.statistics));
    this.emptyElement.hidden = weeks.length > 0; // empty state (REQ-068 AC4, F7)
    this.chartElement.hidden = weeks.length === 0;
    this.chartElement.replaceChildren();
    const maxTotal = Math.max(...weeks.map((week) => week.total), 1);
    for (const week of weeks) {
      this.chartElement.appendChild(this.buildWeekGroup(week, maxTotal));
    }
  }

  /** One week group: two bars scaled against the week maximum (REQ-068 AC1). */
  private buildWeekGroup(week: StatisticsWeek, maxTotal: number): HTMLElement {
    const group = document.createElement('div');
    group.className = 'statistics-week';
    group.dataset.week = week.weekKey;
    group.setAttribute('role', 'group'); // aria-label needs a role to be announced (M3)
    group.setAttribute(
      'aria-label',
      `${statisticsWeekAriaLabel} ${week.week} (${weekRangeLabel(week.firstDateKey, week.lastDateKey)}): ${week.correct} ${statisticsCorrectBarLabel}, ${week.total} ${statisticsTotalBarLabel}`,
    );
    const bars = document.createElement('div');
    bars.className = 'statistics-bars';
    for (const [className, value] of [
      ['statistics-bar-correct', week.correct],
      ['statistics-bar-total', week.total],
    ] as const) {
      const bar = document.createElement('span');
      bar.className = `statistics-bar ${className}`;
      // Height relative to the largest "insgesamt" value; zero keeps a stub.
      bar.style.height = `${Math.max((value / maxTotal) * 100, 2)}%`;
      bar.setAttribute('aria-hidden', 'true');
      bars.appendChild(bar);
    }
    const weekElement = document.createElement('span');
    weekElement.className = 'statistics-week-label';
    weekElement.textContent = `${statisticsWeekShortLabel} ${week.week}`;
    const rangeElement = document.createElement('span');
    rangeElement.className = 'statistics-week-range';
    rangeElement.textContent = weekRangeLabel(week.firstDateKey, week.lastDateKey);
    const valuesElement = document.createElement('span');
    valuesElement.className = 'statistics-values';
    valuesElement.textContent = `${week.correct}/${week.total}`;
    group.appendChild(bars);
    group.appendChild(weekElement);
    group.appendChild(rangeElement);
    group.appendChild(valuesElement);
    return group;
  }
}
