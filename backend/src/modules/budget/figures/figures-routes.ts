import type { FastifyInstance } from 'fastify';
import figuresController from 'src/modules/budget/figures/figures-controller';
import type { StatisticsRequest, SuggestionsRequest } from 'src/modules/budget/figures/figures-models';
import { StatisticsQuerySchema, SuggestionsQuerySchema } from 'src/modules/budget/figures/figures-models';

/**
 * @function figuresRoutes
 * @description Defines the routes of the figures the server works out from the operations, so the apps never hold them
 * all: a month's spending, the Analysis tab, the Statistics tab, and the operation editor's suggestions.
 */
export default function (fastify: FastifyInstance): void {
    fastify.get<StatisticsRequest>('/statistics', {
        preHandler: [fastify.identity.authenticate],
        schema: {
            querystring: StatisticsQuerySchema
        }
    }, figuresController.statistics);

    fastify.get<SuggestionsRequest>('/suggestions', {
        preHandler: [fastify.identity.authenticate],
        schema: {
            querystring: SuggestionsQuerySchema
        }
    }, figuresController.suggestions);
}
