import { startOfDay } from 'modules/budget/budget-dates';
import type { Operation } from 'modules/budget/budget-models';

/**
 * @interface DayGroup
 * @description The operations of one day, the way History groups them.
 */
export interface DayGroup {
    date: Date; /*!< The day's midnight */
    operations: Operation[]; /*!< Its operations, latest first */
    spent: number; /*!< Their euro total */
}

/**
 * @function euroAmount
 * @description What an operation cost in euros, at the rate it was logged with.
 */
export function euroAmount(operation: Operation): number {
    return operation.amount * operation.rateToEuro;
}

/**
 * @function dayGroups
 * @description Operations grouped by day, latest day first and latest operation first within it.
 */
export function dayGroups(operations: readonly Operation[]): DayGroup[] {
    const groups = new Map<number, Operation[]>();

    for (const operation of operations) {
        const day = startOfDay(operation.date).getTime();

        groups.set(day, [...(groups.get(day) ?? []), operation]);
    }

    return [...groups.entries()]
        .sort(([left], [right]) => right - left)
        .map(([day, members]) => {
            const sorted = members.toSorted((left, right) => right.date.getTime() - left.date.getTime());

            return {
                date: new Date(day),
                operations: sorted,
                spent: sorted.reduce((total, operation) => total + euroAmount(operation), 0)
            };
        });
}

/**
 * @function foldText
 * @description Reduces a text for matching what is typed against it: trimmed, in lower case and without accents.
 */
export function foldText(text: string): string {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

