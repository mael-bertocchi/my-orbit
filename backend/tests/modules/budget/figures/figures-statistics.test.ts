import type { StatisticsRow } from 'src/modules/budget/figures/figures-statistics';
import { statisticsOf } from 'src/modules/budget/figures/figures-statistics';
import { describe, expect, it } from 'vitest';

/**
 * @function row
 * @description An operation in the budget, in euros unless said otherwise
 */
function row(fields: Partial<StatisticsRow> & Pick<StatisticsRow, 'day' | 'amount'>): StatisticsRow {
    return {
        id: `${fields.day}-${String(fields.amount)}`,
        name: 'Coffee',
        categoryId: 'coffee',
        rateToEuro: 1,
        isOnline: false,
        recurringId: null,
        ...fields
    };
}

/**
 * @constant ROWS
 * @description Operations over two months and two years
 */
const ROWS: StatisticsRow[] = [
    row({ day: '2025-12-10', amount: 7 }),
    row({ day: '2026-11-02', amount: 40, categoryId: 'shopping', isOnline: true }),
    row({ day: '2026-11-20', amount: 100 }),
    row({ day: '2026-12-01', amount: 10, rateToEuro: 0.5 }),
    row({ day: '2026-12-03', amount: 60, categoryId: 'shopping', recurringId: 'rent' }),
    row({ day: '2026-12-03', amount: 2 })
];

describe('statisticsOf', () => {
    it('measures a month under way against the month before by the same day', () => {
        const figures = statisticsOf(ROWS, 'month', '2026-12', '2026-12-15');

        expect(figures.from).toBe('2026-12-01');
        expect(figures.to).toBe('2026-12-15');
        expect(figures.isUnderWay).toBe(true);
        expect(figures.dayCount).toBe(15);
        expect(figures.spent).toBe(67);
        expect(figures.byCategory).toEqual({ coffee: 7, shopping: 60 });
        expect(figures.previous).toEqual({ from: '2026-11-01', to: '2026-11-15', spent: 40, operationCount: 1 });
        expect(figures.points).toHaveLength(31);
        expect(figures.points[2]).toEqual({ key: '2026-12-03', spent: 62, total: 67, previousTotal: 40 });
        expect(figures.points[15]?.total).toBeNull();
        expect(figures.largest.map((entry) => entry.spent)).toEqual([60, 5, 2]);
        expect(figures.busiestDay).toEqual({ day: '2026-12-03', spent: 62 });
        expect(figures.online).toBe(0);
        expect(figures.inPerson).toBe(7);
        expect(figures.months.at(-1)).toEqual({ month: '2026-12', isCurrent: true, spent: 67 });
    });

    it('measures a month that is over against the whole month before', () => {
        const figures = statisticsOf(ROWS, 'month', '2026-11', '2026-12-15');

        expect(figures.to).toBe('2026-11-30');
        expect(figures.isUnderWay).toBe(false);
        expect(figures.previous?.to).toBe('2026-10-31');
        expect(figures.months.at(-1)).toEqual({ month: '2026-11', isCurrent: false, spent: 140 });
    });

    it('measures a year month by month against the year before', () => {
        const figures = statisticsOf(ROWS, 'year', '2026', '2026-12-15');

        expect(figures.previous).toEqual({ from: '2025-01-01', to: '2025-12-15', spent: 7, operationCount: 1 });
        expect(figures.points).toHaveLength(12);
        expect(figures.points[10]).toEqual({ key: '2026-11', spent: 140, total: 140, previousTotal: 0 });
        expect(figures.points[11]).toEqual({ key: '2026-12', spent: 67, total: 207, previousTotal: 7 });
    });

    it('measures everything from the first operation, with no period before', () => {
        const figures = statisticsOf(ROWS, 'all', '', '2026-12-15');

        expect(figures.from).toBe('2025-12-10');
        expect(figures.previous).toBeNull();
        expect(figures.points).toHaveLength(13);
        expect(figures.points[0]).toEqual({ key: '2025-12', spent: 7, total: 7, previousTotal: null });
        expect(figures.spent).toBe(214);
    });
});
