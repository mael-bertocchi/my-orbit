import CategoryIconComponent from 'components/category-icon/category-icon';
import EmptyStateComponent from 'components/empty-state/empty-state';
import PageHeaderComponent from 'components/page-header/page-header';
import TrackBarComponent from 'components/track-bar/track-bar';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Maybe, Perhaps } from 'models';
import { compareMonth, isNotable } from 'modules/budget/budget-analysis';
import { categoryName, hexColor } from 'modules/budget/budget-categories';
import { dayKey, daysInMonth, monthKey, monthStart, parseMonthKey, shiftMonth } from 'modules/budget/budget-dates';
import { euro, monthTitle } from 'modules/budget/budget-formatting';
import { useDocument, useServerData } from 'modules/budget/budget-hooks';
import type { CategorySpend } from 'modules/budget/budget-math';
import { categorySpends, monthlyBudgetFor, summary, toDispatch } from 'modules/budget/budget-math';
import type { MonthFigures } from 'modules/budget/budget-models';
import budgetService from 'modules/budget/budget-service';
import { t } from 'modules/language/language-service';
import BudgetCurveComponent from 'pages/budget/budget-curve/budget-curve';
import BudgetLimitsComponent from 'pages/budget/budget-limits/budget-limits';
import BudgetLoadingComponent from 'pages/budget/budget-loading/budget-loading';
import TrendBadgeComponent from 'pages/budget/budget-trend/budget-trend';
import { useState, type JSX } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/**
 * @constant ACCENT
 * @description The month's line colour while there is budget left.
 */
const ACCENT = '#56616F';

/**
 * @constant NEGATIVE
 * @description The colour of anything over budget.
 */
const NEGATIVE = '#FF3B30';

/**
 * @function shownMonth
 * @description The month the address names, or the current one when it names none, a malformed one or one still to
 * come.
 *
 * @param {Maybe<string>} key The month in the address, in YYYY-MM form.
 * @param {Date} now The current date.
 *
 * @returns {Date} The first day of the month to show.
 */
function shownMonth(key: Maybe<string>, now: Date): Date {
    const current = monthStart(now);
    const month = key !== null ? parseMonthKey(key) : null;

    return month === null || month.getTime() > current.getTime() ? current : month;
}

/**
 * @function historyPath
 * @description The History tab filtered on a category and on every day of a month, so a category opened from a past
 * month lists that month's operations.
 *
 * @param {string} categoryId The category to filter on.
 * @param {Date} month The first day of the month to filter on.
 *
 * @returns {string} The address of the filtered History tab.
 */
function historyPath(categoryId: string, month: Date): string {
    const lastDay = new Date(month.getFullYear(), month.getMonth(), daysInMonth(month));
    const params = new URLSearchParams({ category: categoryId, from: dayKey(month), to: dayKey(lastDay) });

    return `/budget/history?${params.toString()}`;
}

/**
 * @interface StatTileComponentProps
 * @description Properties of one figure under the curve
 */
interface StatTileComponentProps {
    label: string; /*!< Its label */
    value: string; /*!< Its figure */
}

/**
 * @function StatTileComponent
 * @description One of the three figures under the curve.
 *
 * @param {StatTileComponentProps} props The properties of the component
 */
function StatTileComponent(props: StatTileComponentProps): JSX.Element {
    return (
        <div className='flex flex-col justify-between rounded-2xl bg-fill px-2 py-3 text-center'>
            <p className='text-[12px] font-medium text-ink-secondary'>{props.label}</p>
            <p className='mt-0.5 text-[19px] font-semibold tracking-tight tabular-nums'>{props.value}</p>
        </div>
    );
}

/**
 * @interface CategoryRowComponentProps
 * @description Properties of one category row
 */
interface CategoryRowComponentProps {
    spend: CategorySpend; /*!< The category and what was spent in it */
    change: Perhaps<Maybe<number>>; /*!< Its change from usual by the same day, as a fraction, null when it usually spends nothing, left out when not worth showing */
    onOpen: () => void; /*!< Called to open its operations */
}

/**
 * @function CategoryRowComponent
 * @description A category against its limit, with its change from usual in the current month. Over the limit, its
 * figures and bar turn red.
 *
 * @param {CategoryRowComponentProps} props The properties of the component
 */
function CategoryRowComponent(props: CategoryRowComponentProps): JSX.Element {
    const range = props.spend.limit > 0 ? `${euro(props.spend.spent)} / ${euro(props.spend.limit)}` : euro(props.spend.spent);

    return (
        <button type='button' onClick={props.onOpen} className='-mx-3 flex w-[calc(100%+1.5rem)] flex-col gap-2.5 rounded-2xl px-3 py-3 text-left pressable'>
            <span className='flex w-full items-center gap-3'>
                <CategoryIconComponent category={props.spend.category} size={34} />
                <span className='min-w-0 flex-1 truncate text-[15px] font-medium'>{categoryName(props.spend.category)}</span>
                {props.change !== undefined && <TrendBadgeComponent change={props.change} />}
                <span className={`shrink-0 whitespace-nowrap text-[14px] tabular-nums ${props.spend.isOverBudget ? 'font-semibold text-negative-text' : 'text-ink-secondary'}`}>
                    {range}
                </span>
            </span>
            <TrackBarComponent progress={props.spend.progress} color={props.spend.isOverBudget ? NEGATIVE : hexColor(props.spend.category.colorHex)} />
        </button>
    );
}

/**
 * @interface MonthContentComponentProps
 * @description Properties of a month in the Budget tab once its figures arrived
 */
interface MonthContentComponentProps {
    month: Date; /*!< The first day of the month */
    figures: MonthFigures; /*!< What it spent, as the server worked it out */
    onEditLimits: () => void; /*!< Opens the limits sheet */
}

/**
 * @function MonthContentComponent
 * @description A month in the Budget tab: what is left to spend, the month's spending day by day against the month
 * before, the spent, days-left and per-day figures, and every
 * category against its limit, with, in the current month, each category's change from what it usually spent by the
 * same day.
 *
 * @param {MonthContentComponentProps} props The properties of the component
 */
function MonthContentComponent(props: MonthContentComponentProps): JSX.Element {
    const document = useDocument();
    const navigate = useNavigate();
    const now = new Date();
    const month = props.month;
    const budget = monthlyBudgetFor(document, month);
    const hasOperations = props.figures.operationCount > 0;
    const figures = summary(props.figures.spent, month, budget, now);
    const isOverBudget = hasOperations && figures.left < 0;
    const dispatch = toDispatch(document.categories, budget);
    const spends = categorySpends(props.figures.byCategory, document.categories, budget).filter((spend) => spend.limit > 0 || spend.spent > 0);
    const isCurrent = month.getTime() === monthStart(now).getTime();
    const comparison = props.figures.comparison !== null ? compareMonth(document, props.figures.comparison) : null;
    const changes = new Map((comparison !== null && comparison.referenceCount > 0 ? comparison.categories.filter(isNotable) : []).map((entry) => [entry.category.id, entry.change]));

    return (
        <div className='mt-6 grid grid-cols-1 gap-5 xl:grid-cols-5'>
            <section className='card flex flex-col p-6 sm:p-8 xl:col-span-2'>
                <p className={`text-[14px] font-medium ${isOverBudget ? 'text-negative-text' : 'text-ink-secondary'}`}>
                    {isOverBudget ? t('budget.overspent') : t('budget.leftToSpend')}
                </p>
                <p className='mt-1 flex flex-wrap items-baseline gap-x-2'>
                    <span className='text-[40px] font-semibold leading-none tracking-tight tabular-nums'>{hasOperations ? euro(Math.abs(figures.left)) : '•'}</span>
                    <span className='text-[14px] text-ink-tertiary'>{hasOperations ? t('budget.of', { amount: euro(figures.limit) }) : t('budget.noOperations')}</span>
                </p>
                <div className='mt-8 flex flex-1 items-end'>
                    <BudgetCurveComponent month={month} days={props.figures.days} limit={figures.limit} color={isOverBudget ? NEGATIVE : ACCENT} />
                </div>
                <div className={`mt-6 grid w-full gap-2.5 ${isCurrent ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    <StatTileComponent label={t('budget.spent')} value={hasOperations ? euro(figures.spent) : '•'} />
                    {isCurrent && <StatTileComponent label={t('budget.daysLeft')} value={hasOperations ? String(figures.daysLeft) : '•'} />}
                    {isCurrent && <StatTileComponent label={t('budget.perDay')} value={hasOperations ? euro(figures.perDay) : '•'} />}
                    {!isCurrent && <StatTileComponent label={t('budget.dailyAverage')} value={hasOperations ? euro(figures.dailyAverage) : '•'} />}
                </div>
            </section>

            <section className='card p-6 sm:p-8 xl:col-span-3'>
                <div className='flex items-baseline justify-between gap-4'>
                    <h2 className='text-[20px] font-semibold tracking-tight'>{t('budget.byCategory')}</h2>
                    <button type='button' onClick={props.onEditLimits} className='text-[15px] font-medium text-accent hover:text-accent-strong'>
                        {t('budget.editLimits')}
                    </button>
                </div>
                {hasOperations && dispatch > 0 && (
                    <p className='mt-1 text-[13px] text-accent'>
                        {t('budget.notDispatched', { amount: euro(dispatch) })}
                    </p>
                )}

                <div className='mt-4'>
                    {!hasOperations && <EmptyStateComponent message={t('budget.emptyMonth')} />}
                    {hasOperations && spends.length === 0 && (
                        <EmptyStateComponent message={t('budget.noSpending')} />
                    )}
                    {hasOperations && spends.map((spend) => (
                        <CategoryRowComponent key={spend.category.id} spend={spend} change={changes.has(spend.category.id) ? changes.get(spend.category.id) ?? null : undefined} onOpen={() => navigate(historyPath(spend.category.id, month))} />
                    ))}
                </div>
            </section>
        </div>
    );
}

/**
 * @function BudgetOverviewComponent
 * @description The Budget tab: what is left to spend in a month, the spent, days-left and per-day figures, and every
 * category against its limit. In the current month, each category's change from what it usually spent by the same
 * day. What a month spent is worked out by the server; each month is measured against its own budget, which can be
 * edited at any time. The month shown lives in the address, so coming back from a category's operations lands on the
 * same month.
 */
function BudgetOverviewComponent(): JSX.Element {
    const [params, setParams] = useSearchParams();
    const [showLimits, setShowLimits] = useState(false);

    const now = new Date();
    const month = shownMonth(params.get('month'), now);
    const key = monthKey(month);
    const { data, error } = useServerData(async () => await budgetService.monthFigures(key), key);
    const canGoForward = month.getTime() < monthStart(now).getTime();

    /**
     * @function showMonth
     * @description Puts a month in the address, or takes it out for the current one.
     */
    const showMonth = (next: Date): void => {
        setParams(next.getTime() !== monthStart(now).getTime() ? { month: monthKey(next) } : {}, { replace: true });
    };

    const monthArrows = (
        <>
            <button type='button' aria-label={t('budget.previousMonth')} onClick={() => showMonth(shiftMonth(month, -1))} className='flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-control transition hover:bg-fill'>
                <ChevronLeft size={19} strokeWidth={2.4} />
            </button>
            <button type='button' aria-label={t('budget.nextMonth')} disabled={!canGoForward} onClick={() => showMonth(shiftMonth(month, 1))} className='flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-control transition hover:bg-fill disabled:opacity-35 disabled:hover:bg-white'>
                <ChevronRight size={19} strokeWidth={2.4} />
            </button>
        </>
    );

    return (
        <div className='animate-rise'>
            <PageHeaderComponent trailing={monthArrows}>
                <p className='eyebrow'>{t('budget.eyebrow')}</p>
                <h1 className='mt-1 whitespace-nowrap text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]'>
                    {monthTitle(month)} <span className='font-normal text-ink-tertiary'>{month.getFullYear()}</span>
                </h1>
            </PageHeaderComponent>

            {data !== null ? <MonthContentComponent month={month} figures={data} onEditLimits={() => setShowLimits(true)} /> : <BudgetLoadingComponent error={error} />}

            <BudgetLimitsComponent month={month} open={showLimits} onClose={() => setShowLimits(false)} />
        </div>
    );
}

export default BudgetOverviewComponent;
