import type { Spending, WeekdaySpend } from 'src/modules/budget/figures/figures-math';
import { dailySpending, euroAmount, monthOf, monthTotals, shiftDay, shiftMonth, spendingOf } from 'src/modules/budget/figures/figures-math';
import type { OperationRow } from 'src/modules/budget/places/places-service';
import type { Maybe } from 'src/shared/models';

/**
 * @constant PERIODS
 * @description The spans the statistics cover: a month, a year, or everything since the first operation.
 */
export const PERIODS = ['month', 'year', 'all'] as const;

/**
 * @constant LARGEST_COUNT
 * @description How many of the costliest operations the statistics list.
 */
const LARGEST_COUNT = 5;

/**
 * @type Period
 * @description A span the statistics cover.
 */
export type Period = (typeof PERIODS)[number];

/**
 * @type StatisticsRow
 * @description The columns of an operation the statistics read.
 */
export type StatisticsRow = Pick<OperationRow, 'id' | 'day' | 'name' | 'amount' | 'rateToEuro' | 'categoryId' | 'isOnline' | 'recurringId'>;

/**
 * @interface StatisticsPoint
 * @description One step of the evolution curve, a day in a month and a month otherwise.
 */
export interface StatisticsPoint {
    key: string; /*!< The day as `YYYY-MM-DD`, or the month as `YYYY-MM` */
    spent: Maybe<number>; /*!< Euros spent in it, null once past the last day measured */
    total: Maybe<number>; /*!< Euros spent from the start of the period to it, null once past the last day measured */
    previousTotal: Maybe<number>; /*!< Euros the period before spent to the same step, null without a period before */
}

/**
 * @interface PreviousSpending
 * @description What the period before spent, to the same day while the period is under way.
 */
export interface PreviousSpending {
    from: string; /*!< Its first day, as `YYYY-MM-DD` */
    to: string; /*!< The last day measured, as `YYYY-MM-DD` */
    spent: number; /*!< Euros spent */
    operationCount: number; /*!< How many operations */
}

/**
 * @interface LargestOperation
 * @description One of the costliest operations of the period.
 */
export interface LargestOperation {
    id: string; /*!< Its id */
    name: string; /*!< Its name */
    day: string; /*!< Its day, as `YYYY-MM-DD` */
    categoryId: string; /*!< Its category */
    spent: number; /*!< Euros spent */
}

/**
 * @interface DayTotal
 * @description What one day spent.
 */
export interface DayTotal {
    day: string; /*!< The day, as `YYYY-MM-DD` */
    spent: number; /*!< Euros spent */
}

/**
 * @interface MonthSpend
 * @description What a month spent, for the month by month chart.
 */
export interface MonthSpend {
    month: string; /*!< The month, as `YYYY-MM` */
    isCurrent: boolean; /*!< Whether it is the current month, still under way */
    spent: number; /*!< Euros spent */
}

/**
 * @interface StatisticsFigures
 * @description What the Statistics tab shows for a period and the categories picked.
 */
export interface StatisticsFigures extends Spending {
    period: Period; /*!< The span covered */
    from: string; /*!< Its first day, as `YYYY-MM-DD` */
    to: string; /*!< The last day measured, today at the latest, as `YYYY-MM-DD` */
    isUnderWay: boolean; /*!< Whether the period goes on past today, so the period before is measured to the same day */
    today: string; /*!< The owner's day the figures were worked out on, as `YYYY-MM-DD` */
    dayCount: number; /*!< How many days are measured */
    operationCount: number; /*!< How many operations */
    previous: Maybe<PreviousSpending>; /*!< The period before, null for everything */
    points: StatisticsPoint[]; /*!< The evolution curve, the first step first */
    largest: LargestOperation[]; /*!< The costliest operations, the costliest first */
    busiestDay: Maybe<DayTotal>; /*!< The day that spent the most, if any spent */
    weekdays: WeekdaySpend[]; /*!< What each weekday cost on average, Monday first, recurring operations left out */
    online: number; /*!< Euros spent online, recurring operations left out */
    inPerson: number; /*!< Euros spent in person, recurring operations left out */
    months: MonthSpend[]; /*!< The twelve months up to the last one measured, the oldest first */
}

/**
 * @interface DayRange
 * @description A span of days, both ends included.
 */
interface DayRange {
    from: string; /*!< The first day, as `YYYY-MM-DD` */
    to: string; /*!< The last day, as `YYYY-MM-DD` */
}

/**
 * @function lastDayOf
 * @description The last day of a month, as `YYYY-MM-DD`.
 */
function lastDayOf(month: string): string {
    return shiftDay(`${shiftMonth(month, 1)}-01`, -1);
}

/**
 * @function earlierDay
 * @description The earlier of two days.
 */
function earlierDay(left: string, right: string): string {
    return left < right ? left : right;
}

/**
 * @function daysBetween
 * @description How many days a span holds, none when it ends before it starts.
 */
function daysBetween(range: DayRange): number {
    return Math.max(0, Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86_400_000) + 1);
}

/**
 * @function inRange
 * @description Whether a day falls within a span.
 */
function inRange(day: string, range: DayRange): boolean {
    return day >= range.from && day <= range.to;
}

/**
 * @function periodRange
 * @description The days a period covers, from its first to its last, and the last one measured: today while it is under
 * way. Everything starts on the day of the first operation.
 */
function periodRange(period: Period, anchor: string, rows: readonly StatisticsRow[], today: string): DayRange & { end: string } {
    if (period === 'month') {
        return { from: `${anchor}-01`, to: earlierDay(lastDayOf(anchor), today), end: lastDayOf(anchor) };
    }

    if (period === 'year') {
        return { from: `${anchor}-01-01`, to: earlierDay(`${anchor}-12-31`, today), end: `${anchor}-12-31` };
    }

    const first = rows.reduce((earliest, row) => earlierDay(earliest, row.day), today);

    return { from: first, to: today, end: today };
}

/**
 * @function previousRange
 * @description The period before, measured to the same day while the period is under way, and whole once it is over. A
 * day the period before lacks, such as the 31st after a month of 30 days, falls back on its last day.
 */
function previousRange(period: Period, anchor: string, range: DayRange & { end: string }): Maybe<DayRange> {
    if (period === 'all') {
        return null;
    }

    const isOver = range.to === range.end;

    if (period === 'month') {
        const month = shiftMonth(anchor, -1);
        const end = lastDayOf(month);

        return { from: `${month}-01`, to: isOver ? end : earlierDay(`${month}-${range.to.slice(8, 10)}`, end) };
    }

    const year = String(Number(anchor) - 1);
    const sameDay = `${year}${range.to.slice(4)}`;

    return { from: `${year}-01-01`, to: isOver ? `${year}-12-31` : earlierDay(sameDay, lastDayOf(sameDay.slice(0, 7))) };
}

/**
 * @function monthPoints
 * @description The evolution of a month, day by day, against the month before by the same day.
 */
function monthPoints(rows: readonly StatisticsRow[], anchor: string, to: string): StatisticsPoint[] {
    return dailySpending(rows, anchor, to).map((entry) => ({ key: `${anchor}-${String(entry.day).padStart(2, '0')}`, spent: entry.spent, total: entry.total, previousTotal: entry.previousTotal }));
}

/**
 * @function monthSums
 * @description What each month spent, by month.
 */
function monthSums(rows: readonly StatisticsRow[]): Map<string, number> {
    const sums = new Map<string, number>();

    for (const row of rows) {
        sums.set(monthOf(row.day), (sums.get(monthOf(row.day)) ?? 0) + euroAmount(row));
    }

    return sums;
}

/**
 * @function monthlyPoints
 * @description The evolution over months, month by month, from a first month to a last, each step running to its end;
 * with the period before, against its months taken in the same order.
 */
function monthlyPoints(rows: readonly StatisticsRow[], first: string, last: string, to: string, previousFirst: Maybe<string>): StatisticsPoint[] {
    const sums = monthSums(rows);
    const points: StatisticsPoint[] = [];
    let total = 0;
    let previousTotal = 0;

    for (let month = first, index = 0; month <= last; month = shiftMonth(month, 1), index += 1) {
        const isMeasured = month <= monthOf(to);

        total += isMeasured ? sums.get(month) ?? 0 : 0;
        previousTotal += previousFirst !== null ? sums.get(shiftMonth(previousFirst, index)) ?? 0 : 0;
        points.push({ key: month, spent: isMeasured ? sums.get(month) ?? 0 : null, total: isMeasured ? total : null, previousTotal: previousFirst !== null ? previousTotal : null });
    }

    return points;
}

/**
 * @function weekdayOf
 * @description The weekday of a day, 0 for Sunday.
 */
function weekdayOf(day: string): number {
    return new Date(`${day}T00:00:00.000Z`).getUTCDay();
}

/**
 * @function weekdayAverages
 * @description What each weekday of a span cost on average, Monday first: each weekday's spending over how many times
 * it came in the span.
 */
function weekdayAverages(rows: readonly StatisticsRow[], range: DayRange): WeekdaySpend[] {
    const totals = Array.from({ length: 7 }, () => 0);
    const counts = Array.from({ length: 7 }, () => 0);

    for (let day = range.from; day <= range.to; day = shiftDay(day, 1)) {
        counts[weekdayOf(day)] = (counts[weekdayOf(day)] ?? 0) + 1;
    }

    for (const row of rows) {
        totals[weekdayOf(row.day)] = (totals[weekdayOf(row.day)] ?? 0) + euroAmount(row);
    }

    return [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, average: (totals[weekday] ?? 0) / Math.max(1, counts[weekday] ?? 0) }));
}

/**
 * @function busiestDayOf
 * @description The day that spent the most, the earliest on a tie, none when nothing was spent.
 */
function busiestDayOf(rows: readonly StatisticsRow[]): Maybe<DayTotal> {
    const days = new Map<string, number>();

    for (const row of rows) {
        days.set(row.day, (days.get(row.day) ?? 0) + euroAmount(row));
    }

    const sorted = [...days.entries()].sort(([leftDay, left], [rightDay, right]) => right - left || leftDay.localeCompare(rightDay));
    const [best] = sorted;

    return best !== undefined && best[1] > 0 ? { day: best[0], spent: best[1] } : null;
}

/**
 * @function statisticsOf
 * @description Works out the statistics of a period from the operations of the categories picked: what it spent in all
 * and per category, against the period before by the same day, its evolution step by step, its costliest operations and
 * day, what each weekday cost and how it was paid, and the twelve months up to its last day measured. Recurring
 * operations count everywhere but in the weekdays and the way of paying, which they would skew.
 *
 * @param {readonly StatisticsRow[]} rows Every operation of the categories picked.
 * @param {Period} period The span covered.
 * @param {string} anchor The month as `YYYY-MM` or the year as `YYYY`, unused for everything.
 * @param {string} today The owner's day, as `YYYY-MM-DD`.
 *
 * @returns {Omit<StatisticsFigures, 'today'>} The statistics.
 */
export function statisticsOf(rows: readonly StatisticsRow[], period: Period, anchor: string, today: string): Omit<StatisticsFigures, 'today'> {
    const range = periodRange(period, anchor, rows, today);
    const previous = previousRange(period, anchor, range);
    const inPeriod = rows.filter((row) => inRange(row.day, range));
    const habits = inPeriod.filter((row) => row.recurringId === null);
    const previousRows = previous !== null ? rows.filter((row) => inRange(row.day, previous)) : [];
    const largest = [...inPeriod].sort((left, right) => euroAmount(right) - euroAmount(left) || right.day.localeCompare(left.day)).slice(0, LARGEST_COUNT);
    let points = monthlyPoints(rows, monthOf(range.from), monthOf(range.end), range.to, null);

    if (period === 'month') {
        points = monthPoints(rows, anchor, range.to);
    }

    if (period === 'year') {
        points = monthlyPoints(rows, `${anchor}-01`, `${anchor}-12`, range.to, `${String(Number(anchor) - 1)}-01`);
    }

    return {
        period,
        from: range.from,
        to: range.to,
        isUnderWay: range.to !== range.end,
        dayCount: daysBetween(range),
        operationCount: inPeriod.length,
        ...spendingOf(inPeriod),
        previous: previous !== null ? { ...previous, spent: spendingOf(previousRows).spent, operationCount: previousRows.length } : null,
        points,
        largest: largest.map((row) => ({ id: row.id, name: row.name, day: row.day, categoryId: row.categoryId, spent: euroAmount(row) })),
        busiestDay: busiestDayOf(inPeriod),
        weekdays: weekdayAverages(habits, range),
        online: habits.filter((row) => row.isOnline).reduce((total, row) => total + euroAmount(row), 0),
        inPerson: habits.filter((row) => !row.isOnline).reduce((total, row) => total + euroAmount(row), 0),
        months: monthTotals(rows, range.to).map((total) => ({ month: total.month, isCurrent: total.month === monthOf(today), spent: total.spent }))
    };
}
