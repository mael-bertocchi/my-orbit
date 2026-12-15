import { dailySpending, latestPlace, monthTotals, nameSuggestions, shiftDay, shiftMonth } from 'src/modules/budget/figures/figures-math';
import type { OperationRow } from 'src/modules/budget/places/places-service';
import { describe, expect, it } from 'vitest';

/**
 * @function row
 * @description An operation in the budget, in euros unless said otherwise
 */
function row(fields: Partial<OperationRow> & Pick<OperationRow, 'day' | 'amount'>): OperationRow {
    return {
        id: `${fields.day}-${String(fields.amount)}`,
        time: '12:00',
        name: 'Coffee',
        description: null,
        categoryId: 'coffee',
        location: null,
        placeId: null,
        place: null,
        currencyCode: 'EUR',
        rateToEuro: 1,
        isOnline: false,
        recurringId: null,
        deletedAt: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        ...fields
    };
}

describe('dates', () => {
    it('moves across months and years', () => {
        expect(shiftMonth('2026-01', -1)).toBe('2025-12');
        expect(shiftMonth('2026-11', 2)).toBe('2027-01');
        expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    });
});

describe('dailySpending', () => {
    it('sets each day against the same day of the month before and stops at today', () => {
        const rows = [
            row({ day: '2026-11-01', amount: 10 }),
            row({ day: '2026-11-02', amount: 20, rateToEuro: 0.5 }),
            row({ day: '2026-10-02', amount: 5 }),
            row({ day: '2026-10-31', amount: 100 }),
            row({ day: '2026-09-01', amount: 999 })
        ];
        const days = dailySpending(rows, '2026-11', '2026-11-02');

        expect(days).toHaveLength(30);
        expect(days.slice(0, 3)).toEqual([{ day: 1, spent: 10, total: 10, previousTotal: 0 }, { day: 2, spent: 10, total: 20, previousTotal: 5 }, { day: 3, spent: null, total: null, previousTotal: 5 }]);
    });

    it('keeps the last total of a shorter month before', () => {
        const days = dailySpending([row({ day: '2026-02-28', amount: 40 })], '2026-03', '2026-11-02');

        expect(days.at(-1)).toEqual({ day: 31, spent: 0, total: 0, previousTotal: 40 });
    });
});

describe('monthTotals', () => {
    it('starts at the first operation and ends with the current month', () => {
        const totals = monthTotals([row({ day: '2026-09-14', amount: 12, rateToEuro: 0.5 })], '2026-11-02');

        expect(totals.map((total) => [total.month, total.spent, total.isCurrent])).toEqual([['2026-09', 6, false], ['2026-10', 0, false], ['2026-11', 0, true]]);
    });
});

describe('suggestions', () => {
    it('ranks names by match, then use, leaving the full name out', () => {
        const rows = [row({ day: '2026-11-01', amount: 1, name: 'Starbucks' }), row({ day: '2026-11-02', amount: 1, name: 'Starbucks' }), row({ day: '2026-11-03', amount: 1, name: 'Star' }), row({ day: '2026-11-04', amount: 1, name: 'Big Star' })];

        expect(nameSuggestions(rows, 'star')).toEqual(['Starbucks', 'Big Star']);
        expect(latestPlace(rows)).toBeNull();
    });
});
