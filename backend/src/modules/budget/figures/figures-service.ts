import type { PrismaClient } from 'prisma/generated/prisma/client';
import { latestPlace, monthOf, nameSuggestions, placeSuggestions } from 'src/modules/budget/figures/figures-math';
import type { Period, StatisticsFigures } from 'src/modules/budget/figures/figures-statistics';
import { statisticsOf } from 'src/modules/budget/figures/figures-statistics';
import type { PlaceReference } from 'src/modules/budget/places/places-models';
import type { OperationRow } from 'src/modules/budget/places/places-service';
import { WITH_PLACE } from 'src/modules/budget/places/places-service';
import type { Maybe } from 'src/shared/models';

/**
 * @interface Suggestions
 * @description What the operation editor suggests.
 */
export interface Suggestions {
    names: string[]; /*!< The names of earlier operations matching the name typed */
    places: PlaceReference[]; /*!< The cities of earlier operations matching the city typed */
    latestPlace: Maybe<PlaceReference>; /*!< The city of the latest in-person operation, for a new one */
}

/**
 * @function liveRows
 * @description Reads every operation in the budget, the latest first, the trash left out.
 *
 * @param {PrismaClient} prisma The database client.
 *
 * @returns {Promise<OperationRow[]>} The operations.
 */
async function liveRows(prisma: PrismaClient): Promise<OperationRow[]> {
    return await prisma.budgetOperation.findMany({ where: { deletedAt: null }, orderBy: [{ day: 'desc' }, { time: 'desc' }], include: WITH_PLACE });
}

/**
 * @constant STATISTICS_COLUMNS
 * @description The only columns the statistics read: no city, no note.
 */
const STATISTICS_COLUMNS = { id: true, day: true, name: true, amount: true, rateToEuro: true, categoryId: true, isOnline: true, recurringId: true } as const;

/**
 * @function anchorOf
 * @description The month or the year the statistics are about: the one asked for when it fits the span, else the
 * current one.
 */
function anchorOf(period: Period, anchor: Maybe<string>, today: string): string {
    if (period === 'month') {
        return anchor !== null && anchor.length === 7 ? anchor : monthOf(today);
    }

    return anchor !== null && anchor.length === 4 ? anchor : today.slice(0, 4);
}

/**
 * @function statisticsFigures
 * @description Works out what the Statistics tab shows for a period and the categories picked.
 *
 * @param {PrismaClient} prisma The database client.
 * @param {Period} period The span covered.
 * @param {Maybe<string>} anchor The month (`YYYY-MM`) or the year (`YYYY`) asked for, the current one when null.
 * @param {string[]} categories The categories picked, every category when empty.
 * @param {string} today The owner's day, as `YYYY-MM-DD`.
 *
 * @returns {Promise<StatisticsFigures>} The figures.
 */
export async function statisticsFigures(prisma: PrismaClient, period: Period, anchor: Maybe<string>, categories: string[], today: string): Promise<StatisticsFigures> {
    const where = categories.length !== 0 ? { deletedAt: null, categoryId: { in: categories } } : { deletedAt: null };
    const rows = await prisma.budgetOperation.findMany({ where, select: STATISTICS_COLUMNS });

    return { today, ...statisticsOf(rows, period, anchorOf(period, anchor, today), today) };
}

/**
 * @function suggestionsFor
 * @description Works out what the operation editor suggests for what is typed.
 *
 * @param {PrismaClient} prisma The database client.
 * @param {string} name The name typed.
 * @param {string} city The city typed.
 *
 * @returns {Promise<Suggestions>} The suggestions.
 */
export async function suggestionsFor(prisma: PrismaClient, name: string, city: string): Promise<Suggestions> {
    const rows = await liveRows(prisma);

    return { names: nameSuggestions(rows, name), places: placeSuggestions(rows, city), latestPlace: latestPlace(rows) };
}
