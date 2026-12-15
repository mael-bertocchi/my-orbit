import type { RequestGenericInterface } from 'fastify';
import { PERIODS } from 'src/modules/budget/figures/figures-statistics';
import { z } from 'zod';

/**
 * @constant MonthQuerySchema
 * @description Zod schema for the month the figures are about, as `YYYY-MM`.
 */
export const MonthQuerySchema = z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/)
});

/**
 * @constant SuggestionsQuerySchema
 * @description Zod schema for what is typed in the operation editor: a name and a city, each optional.
 */
export const SuggestionsQuerySchema = z.object({
    name: z.string().max(120).default(''),
    city: z.string().max(200).default('')
});

/**
 * @constant StatisticsQuerySchema
 * @description Zod schema for the statistics asked for: the span, the month (`YYYY-MM`) or the year (`YYYY`) it is
 * about, the current one when left out, and the categories picked, as ids separated by commas, every category when empty.
 */
export const StatisticsQuerySchema = z.object({
    period: z.enum(PERIODS).default('month'),
    anchor: z.string().regex(/^\d{4}(-\d{2})?$/).optional(),
    categories: z.string().max(2000).default('')
});

/**
 * @interface MonthFiguresRequest
 * @description Fastify request generic for the figures of a month.
 *
 * @extends RequestGenericInterface
 */
export interface MonthFiguresRequest extends RequestGenericInterface {
    Querystring: z.infer<typeof MonthQuerySchema>; /*!< The month */
}

/**
 * @interface SuggestionsRequest
 * @description Fastify request generic for the suggestions of the operation editor.
 *
 * @extends RequestGenericInterface
 */
export interface SuggestionsRequest extends RequestGenericInterface {
    Querystring: z.infer<typeof SuggestionsQuerySchema>; /*!< What is typed */
}

/**
 * @interface StatisticsRequest
 * @description Fastify request generic for the statistics of a period.
 *
 * @extends RequestGenericInterface
 */
export interface StatisticsRequest extends RequestGenericInterface {
    Querystring: z.infer<typeof StatisticsQuerySchema>; /*!< The period and the categories */
}
