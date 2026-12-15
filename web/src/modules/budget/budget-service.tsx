import type { Category, MonthlyBudget, Operation, OperationPage, OperationQuery, Period, Place, RateSnapshot, RecurringFields, RecurringOperation, StatisticsFigures, StoredState, Suggestions, TrashedOperation } from 'modules/budget/budget-models';
import { OperationPageSchema, PlaceSchema, RateSnapshotSchema, RecurringOperationSchema, StatisticsFiguresSchema, StoredStateSchema, SuggestionsSchema, TrashedOperationSchema } from 'modules/budget/budget-models';
import { dayKey, timeKey } from 'modules/budget/budget-dates';
import { currentLanguage } from 'modules/language/language-service';
import { fetchWithAuthentication } from 'utils/request';
import { z } from 'zod';

/**
 * @function getState
 * @description Reads the budget document and its revision
 *
 * @returns {Promise<StoredState>} The budget, as the server holds it
 */
async function getState(): Promise<StoredState> {
    return await fetchWithAuthentication('/v1/budget/state', { method: 'GET' }, StoredStateSchema);
}

/**
 * @function path
 * @description The path of one budget entry, its id escaped
 *
 * @param {string} collection The kind of entry
 * @param {string} id Its id
 * @returns {string} Its path
 */
function path(collection: string, id: string): string {
    return `/v1/budget/${collection}/${encodeURIComponent(id)}`;
}

/**
 * @type OperationFields
 * @description What an operation holds, as the server takes it on creation or change.
 */
type OperationFields = Omit<Operation, 'id' | 'updatedAt' | 'recurringId' | 'place' | 'date'> & { day: string; time: string };

/**
 * @function operationFields
 * @description What an operation holds, as the server takes it on creation or change
 *
 * @param {Operation} operation The operation
 * @returns {OperationFields} Its fields, without its id, its update stamp, the recurring operation it is an occurrence of
 * and its city's names, which the server sets, and dated by the day and time the device's clock shows
 */
function operationFields(operation: Operation): OperationFields {
    return {
        day: dayKey(operation.date),
        time: timeKey(operation.date),
        name: operation.name,
        description: operation.description ?? null,
        categoryId: operation.categoryId,
        location: operation.location ?? null,
        placeId: operation.placeId ?? null,
        amount: operation.amount,
        currencyCode: operation.currencyCode,
        rateToEuro: operation.rateToEuro,
        isOnline: operation.isOnline
    };
}

/**
 * @function createOperation
 * @description Logs an operation under the id the page minted. Rejects with a conflict when the id is taken.
 *
 * @param {Operation} operation The operation
 * @returns {Promise<void>} Resolves once it is stored
 */
async function createOperation(operation: Operation): Promise<void> {
    await fetchWithAuthentication('/v1/budget/operations', { method: 'POST', body: JSON.stringify({ id: operation.id, ...operationFields(operation) }) }, z.unknown());
}

/**
 * @function updateOperation
 * @description Changes an operation. Rejects with a 404 when it is unknown or in the trash.
 *
 * @param {Operation} operation The operation, as it should now be
 * @returns {Promise<void>} Resolves once it is stored
 */
async function updateOperation(operation: Operation): Promise<void> {
    await fetchWithAuthentication(path('operations', operation.id), { method: 'PATCH', body: JSON.stringify(operationFields(operation)) }, z.unknown());
}

/**
 * @function deleteOperation
 * @description Moves an operation to the trash
 *
 * @param {string} id The operation's id
 * @returns {Promise<void>} Resolves once it is in the trash
 */
async function deleteOperation(id: string): Promise<void> {
    await fetchWithAuthentication(path('operations', id), { method: 'DELETE' }, z.unknown());
}

/**
 * @function deleteEveryOperation
 * @description Moves every operation to the trash, as a reset does
 *
 * @returns {Promise<void>} Resolves once they are in the trash
 */
async function deleteEveryOperation(): Promise<void> {
    await fetchWithAuthentication('/v1/budget/operations', { method: 'DELETE' }, z.unknown());
}

/**
 * @function listOperations
 * @description Reads a page of the operations matching the filters, the latest first
 *
 * @param {OperationQuery} query The filters
 * @param {number} offset How many operations to skip
 * @param {number} limit How many operations to read
 * @returns {Promise<OperationPage>} The page, with how many operations match in all
 */
async function listOperations(query: OperationQuery, offset: number, limit: number): Promise<OperationPage> {
    const params = new URLSearchParams({ categories: query.categories.join(','), query: query.query, queryCategories: query.queryCategories.join(','), offset: String(offset), limit: String(limit) });

    if (query.from !== null) {
        params.set('from', query.from);
    }

    if (query.to !== null) {
        params.set('to', query.to);
    }

    return await fetchWithAuthentication(`/v1/budget/operations?${params.toString()}`, { method: 'GET' }, OperationPageSchema);
}

/**
 * @function statistics
 * @description Reads what the Statistics tab shows for a period and the categories picked, worked out by the server
 *
 * @param {Period} period The span covered
 * @param {string} anchor The month as `YYYY-MM` or the year as `YYYY`, unused for everything
 * @param {readonly string[]} categories The categories picked, none for every category
 * @returns {Promise<StatisticsFigures>} The figures
 */
async function statistics(period: Period, anchor: string, categories: readonly string[]): Promise<StatisticsFigures> {
    const params = new URLSearchParams({ period, categories: categories.join(',') });

    if (period !== 'all') {
        params.set('anchor', anchor);
    }

    return await fetchWithAuthentication(`/v1/budget/figures/statistics?${params.toString()}`, { method: 'GET' }, StatisticsFiguresSchema);
}

/**
 * @function suggestions
 * @description Reads what the operation editor suggests for what is typed
 *
 * @param {string} name The name typed
 * @param {string} city The city typed
 * @returns {Promise<Suggestions>} The suggestions
 */
async function suggestions(name: string, city: string): Promise<Suggestions> {
    const params = new URLSearchParams({ name, city });

    return await fetchWithAuthentication(`/v1/budget/figures/suggestions?${params.toString()}`, { method: 'GET' }, SuggestionsSchema);
}

/**
 * @function listTrash
 * @description Reads the operations in the trash, the most recently deleted first
 *
 * @returns {Promise<TrashedOperation[]>} The deleted operations
 */
async function listTrash(): Promise<TrashedOperation[]> {
    return await fetchWithAuthentication('/v1/budget/operations/trash', { method: 'GET' }, z.array(TrashedOperationSchema));
}

/**
 * @function restoreOperation
 * @description Takes an operation out of the trash, back into the budget
 *
 * @param {string} id The operation's id
 * @returns {Promise<void>} Resolves once it is restored
 */
async function restoreOperation(id: string): Promise<void> {
    await fetchWithAuthentication(`${path('operations', id)}/restore`, { method: 'POST', body: '{}' }, z.unknown());
}

/**
 * @function listRecurring
 * @description Reads the recurring operations, once the server logged their due occurrences
 *
 * @returns {Promise<RecurringOperation[]>} The recurring operations, in the order they were created
 */
async function listRecurring(): Promise<RecurringOperation[]> {
    return await fetchWithAuthentication('/v1/budget/recurring', { method: 'GET' }, z.array(RecurringOperationSchema));
}

/**
 * @function createRecurring
 * @description Creates a recurring operation under a freshly minted id; the server logs its occurrences already due
 *
 * @param {RecurringFields} fields What it logs and when
 * @returns {Promise<RecurringOperation>} The stored recurring operation
 */
async function createRecurring(fields: RecurringFields): Promise<RecurringOperation> {
    return await fetchWithAuthentication('/v1/budget/recurring', { method: 'POST', body: JSON.stringify({ id: crypto.randomUUID().toUpperCase(), ...fields }) }, RecurringOperationSchema);
}

/**
 * @function updateRecurring
 * @description Changes a recurring operation, for its occurrences still to come
 *
 * @param {string} id Its id
 * @param {Partial<RecurringFields>} fields What changes
 * @returns {Promise<RecurringOperation>} The stored recurring operation
 */
async function updateRecurring(id: string, fields: Partial<RecurringFields>): Promise<RecurringOperation> {
    return await fetchWithAuthentication(path('recurring', id), { method: 'PATCH', body: JSON.stringify(fields) }, RecurringOperationSchema);
}

/**
 * @function deleteRecurring
 * @description Deletes a recurring operation; its occurrences already logged stay
 *
 * @param {string} id Its id
 * @returns {Promise<void>} Resolves once it is deleted
 */
async function deleteRecurring(id: string): Promise<void> {
    await fetchWithAuthentication(path('recurring', id), { method: 'DELETE' }, z.unknown());
}

/**
 * @function storeCategory
 * @description Creates a category or replaces what it holds
 *
 * @param {Category} category The category
 * @param {number} position Where it sits in the list
 * @returns {Promise<void>} Resolves once it is stored
 */
async function storeCategory(category: Category, position: number): Promise<void> {
    const body = { name: category.name, symbol: category.symbol, colorHex: category.colorHex, monthlyLimit: category.monthlyLimit, position };

    await fetchWithAuthentication(path('categories', category.id), { method: 'PUT', body: JSON.stringify(body) }, z.unknown());
}

/**
 * @function deleteCategory
 * @description Removes a category
 *
 * @param {string} id The category's id
 * @returns {Promise<void>} Resolves once it is removed
 */
async function deleteCategory(id: string): Promise<void> {
    await fetchWithAuthentication(path('categories', id), { method: 'DELETE' }, z.unknown());
}

/**
 * @function storeSettings
 * @description Stores the monthly budget
 *
 * @param {number} monthlyLimit The monthly budget
 * @returns {Promise<void>} Resolves once it is stored
 */
async function storeSettings(monthlyLimit: number): Promise<void> {
    await fetchWithAuthentication('/v1/budget/settings', { method: 'PUT', body: JSON.stringify({ monthlyLimit }) }, z.unknown());
}

/**
 * @function storeMonth
 * @description Stores the budget of a finished month
 *
 * @param {string} month The month, as `YYYY-MM`
 * @param {MonthlyBudget} budget Its budget
 * @returns {Promise<void>} Resolves once it is stored
 */
async function storeMonth(month: string, budget: MonthlyBudget): Promise<void> {
    await fetchWithAuthentication(path('history', month), { method: 'PUT', body: JSON.stringify(budget) }, z.unknown());
}

/**
 * @function deleteMonth
 * @description Forgets the budget of a finished month
 *
 * @param {string} month The month, as `YYYY-MM`
 * @returns {Promise<void>} Resolves once it is forgotten
 */
async function deleteMonth(month: string): Promise<void> {
    await fetchWithAuthentication(path('history', month), { method: 'DELETE' }, z.unknown());
}

/**
 * @function getRates
 * @description Reads the latest reference rates, in euros per unit
 *
 * @returns {Promise<RateSnapshot>} The rates
 */
async function getRates(): Promise<RateSnapshot> {
    return await fetchWithAuthentication('/v1/budget/rates', { method: 'GET' }, RateSnapshotSchema);
}

/**
 * @function getRatesOn
 * @description Reads the reference rates of one day, in euros per unit
 *
 * @param {string} day The day, as `YYYY-MM-DD`
 * @returns {Promise<RateSnapshot>} The rates
 */
async function getRatesOn(day: string): Promise<RateSnapshot> {
    return await fetchWithAuthentication(`/v1/budget/rates/${day}`, { method: 'GET' }, RateSnapshotSchema);
}

/**
 * @function searchPlaces
 * @description Finds the cities whose name starts with what is typed, named in the page's language
 *
 * @param {string} query What is typed, two letters at least
 * @returns {Promise<Place[]>} The cities, the likeliest first
 */
async function searchPlaces(query: string): Promise<Place[]> {
    return await fetchWithAuthentication(`/v1/budget/places/search?query=${encodeURIComponent(query)}&language=${currentLanguage()}`, { method: 'GET' }, z.array(PlaceSchema));
}

/**
 * @function locatePlace
 * @description Finds the city at a position, named in the page's language. Rejects with a 404 out of any city.
 *
 * @param {number} latitude The latitude
 * @param {number} longitude The longitude
 * @returns {Promise<Place>} The city
 */
async function locatePlace(latitude: number, longitude: number): Promise<Place> {
    return await fetchWithAuthentication(`/v1/budget/places/locate?latitude=${latitude.toFixed(2)}&longitude=${longitude.toFixed(2)}&language=${currentLanguage()}`, { method: 'GET' }, PlaceSchema);
}

export default {
    getState,
    createOperation,
    updateOperation,
    deleteOperation,
    deleteEveryOperation,
    listOperations,
    statistics,
    suggestions,
    listTrash,
    restoreOperation,
    listRecurring,
    createRecurring,
    updateRecurring,
    deleteRecurring,
    storeCategory,
    deleteCategory,
    storeSettings,
    storeMonth,
    deleteMonth,
    getRates,
    getRatesOn,
    searchPlaces,
    locatePlace
};
