import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCodes } from 'http-status-codes';
import type { StatisticsRequest, SuggestionsRequest } from 'src/modules/budget/figures/figures-models';
import { statisticsFigures, suggestionsFor } from 'src/modules/budget/figures/figures-service';
import { followTimeZone } from 'src/modules/budget/state/state-service';
import { dayAt } from 'src/shared/owner-day';

/**
 * @function ownerToday
 * @description The owner's day, in the time zone the browser names in `X-Time-Zone`, or the last one named.
 *
 * @returns {Promise<string>} The day, as `YYYY-MM-DD`.
 */
async function ownerToday(request: FastifyRequest): Promise<string> {
    return dayAt(new Date(), await followTimeZone(request.server.prisma, request.headers['x-time-zone']));
}

/**
 * @function statistics
 * @description Sends the statistics of a period, for the categories picked.
 *
 * @returns {Promise<void>} Resolves when the statistics are sent.
 */
async function statistics(request: FastifyRequest<StatisticsRequest>, reply: FastifyReply): Promise<void> {
    const categories = request.query.categories.split(',').map((id) => id.trim()).filter((id) => id !== '');
    const figures = await statisticsFigures(request.server.prisma, request.query.period, request.query.anchor ?? null, categories, await ownerToday(request));

    reply.status(StatusCodes.OK).send({ data: figures });
}

/**
 * @function suggestions
 * @description Sends what the operation editor suggests for what is typed.
 *
 * @returns {Promise<void>} Resolves when the suggestions are sent.
 */
async function suggestions(request: FastifyRequest<SuggestionsRequest>, reply: FastifyReply): Promise<void> {
    const found = await suggestionsFor(request.server.prisma, request.query.name, request.query.city);

    reply.status(StatusCodes.OK).send({ data: found });
}

export default {
    statistics,
    suggestions
};
