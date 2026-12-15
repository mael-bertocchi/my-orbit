import { dayGroups } from 'modules/budget/budget-math';
import { describe, expect, it } from 'vitest';

import { operation } from '../../support/fixtures';

describe('dayGroups', () => {
    it('groups by day, latest first, with day totals', () => {
        const groups = dayGroups([
            operation({ id: 'a', date: new Date(2026, 8, 26, 9), amount: 5 }),
            operation({ id: 'b', date: new Date(2026, 8, 27, 9), amount: 7 }),
            operation({ id: 'c', date: new Date(2026, 8, 26, 18), amount: 3 })
        ]);

        expect(groups.map((group) => group.spent)).toEqual([7, 8]);
        expect(groups[1]?.operations.map((entry) => entry.id)).toEqual(['c', 'a']);
    });
});
