import DonutComponent from 'components/donut/donut';
import SpinnerComponent from 'components/spinner/spinner';
import { categoriesOf, hexColor } from 'modules/budget/budget-categories';
import { monthKey, monthStart, shiftMonth } from 'modules/budget/budget-dates';
import { differenceColor, euro, monthInSentence, signedEuro } from 'modules/budget/budget-formatting';
import { useBudget, useBudgetContext, useServerData } from 'modules/budget/budget-hooks';
import type { StatisticsFigures } from 'modules/budget/budget-models';
import { BudgetProvider } from 'modules/budget/budget-provider';
import budgetService from 'modules/budget/budget-service';
import { t } from 'modules/language/language-service';
import { useEffect, type JSX } from 'react';

/**
 * @interface WidgetSlice
 * @description What a category spent this month, in its colour
 */
interface WidgetSlice {
    key: string; /*!< The category's id */
    value: number; /*!< Euros spent */
    color: string; /*!< The category's colour */
}

/**
 * @interface ComparisonLineComponentProps
 * @description What the comparison line compares
 */
interface ComparisonLineComponentProps {
    figures: StatisticsFigures; /*!< The month's figures */
}

/**
 * @function ComparisonLineComponent
 * @description The month against the month before by the same day, the difference with its sign.
 *
 * @param {ComparisonLineComponentProps} props The properties of the component
 */
function ComparisonLineComponent(props: ComparisonLineComponentProps): JSX.Element {
    const previous = props.figures.previous?.spent ?? 0;
    const difference = props.figures.spent - previous;
    const period = monthInSentence(shiftMonth(monthStart(new Date()), -1));

    if (Math.round(difference) === 0) {
        return <p className='text-[13px] text-ink-tertiary'>{t('stats.sameAsSameDay', { period })}</p>;
    }

    return (
        <p className='text-[13px] text-ink-tertiary'>
            <span className={`font-semibold tabular-nums ${differenceColor(difference)}`}>{signedEuro(difference)}</span> {t('stats.versusSameDay', { period })}
        </p>
    );
}

/**
 * @function BudgetGlanceComponent
 * @description What this month spent so far against the month before by the same day, and how it is shared among the
 * categories: a bar when its tile is narrow, a ring beside the figures once it is wide enough for both.
 */
function BudgetGlanceComponent(): JSX.Element {
    const { store } = useBudgetContext();
    const { document, status } = useBudget();
    const key = monthKey(monthStart(new Date()));
    const { data: figures, error } = useServerData(async () => await budgetService.statistics('month', key, []), key);

    useEffect(() => {
        if (store.getSnapshot().document === null) {
            void store.refresh();
        }
    }, [store]);

    if (document === null || figures === null) {
        const hasFailed = (document === null && status !== 'syncing') || error !== null;

        return (
            <div className='flex h-[118px] items-center justify-center'>
                {hasFailed ? <p className='text-[14px] text-ink-secondary'>{t('layout.loadFailed')}</p> : <SpinnerComponent />}
            </div>
        );
    }

    const slices: WidgetSlice[] = categoriesOf(document.categories).map((category) => ({ key: category.id, value: figures.byCategory[category.id] ?? 0, color: hexColor(category.colorHex) })).filter((slice) => slice.value > 0).toSorted((left, right) => right.value - left.value);

    return (
        <>
            <div className='roomy:hidden'>
                <p className='text-[13px] font-medium text-ink-secondary'>{t('stats.spentThisMonth')}</p>
                <p className='mt-0.5 text-[30px] font-semibold leading-tight tracking-tight tabular-nums'>{euro(figures.spent)}</p>
                <ComparisonLineComponent figures={figures} />
                <div className='mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-fill'>
                    {slices.map((slice) => (
                        <span key={slice.key} className='h-full' style={{ flexGrow: slice.value, backgroundColor: slice.color }} />
                    ))}
                </div>
            </div>
            <div className='hidden items-center justify-center gap-10 roomy:flex'>
                <DonutComponent slices={slices} size={200} label={t('stats.splitLabel')}>
                    <span className='px-8 text-[12px] font-medium leading-tight text-ink-secondary'>{t('stats.spentThisMonth')}</span>
                    <span className='mt-0.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums'>{euro(figures.spent)}</span>
                </DonutComponent>
                <dl className='flex min-w-0 flex-col gap-5'>
                    <div>
                        <dt className='text-[13px] text-ink-secondary'>{t('stats.operations')}</dt>
                        <dd className='text-[24px] font-semibold tabular-nums'>{figures.operationCount}</dd>
                    </div>
                    <div>
                        <dt className='text-[13px] text-ink-secondary'>{t('stats.perDay')}</dt>
                        <dd className='text-[24px] font-semibold tabular-nums'>{euro(figures.spent / Math.max(1, figures.dayCount))}</dd>
                    </div>
                    <ComparisonLineComponent figures={figures} />
                </dl>
            </div>
        </>
    );
}

/**
 * @function BudgetWidgetComponent
 * @description The spending's tile on the home page, with its own copy of the budget.
 */
function BudgetWidgetComponent(): JSX.Element {
    return (
        <BudgetProvider>
            <BudgetGlanceComponent />
        </BudgetProvider>
    );
}

export default BudgetWidgetComponent;
