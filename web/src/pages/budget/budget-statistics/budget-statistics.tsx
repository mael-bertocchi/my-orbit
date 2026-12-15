import CategoryIconComponent from 'components/category-icon/category-icon';
import DonutComponent from 'components/donut/donut';
import EmptyStateComponent from 'components/empty-state/empty-state';
import FilterChipsComponent from 'components/filter-chips/filter-chips';
import IconTileComponent from 'components/icon-tile/icon-tile';
import type { MonthBar, MonthBarsLabels } from 'components/month-bars/month-bars';
import MonthBarsComponent from 'components/month-bars/month-bars';
import PageHeaderComponent from 'components/page-header/page-header';
import type { LucideIcon } from 'lucide-react';
import { CalendarDays, ChevronLeft, ChevronRight, Flame, Globe, MapPin, Receipt, Tag } from 'lucide-react';
import type { Maybe } from 'models';
import { categoriesOf, categoryName, hexColor } from 'modules/budget/budget-categories';
import { monthKey, monthStart, parseDayKey, parseMonthKey, shiftMonth } from 'modules/budget/budget-dates';
import { dayShort, differenceColor, euro, euroPrecise, monthInSentence, monthShort, monthTitle, monthWithYear, percent, signedEuro, weekdayShort } from 'modules/budget/budget-formatting';
import { useDocument, useServerData } from 'modules/budget/budget-hooks';
import type { Category, Period, StatisticsFigures } from 'modules/budget/budget-models';
import { PERIODS } from 'modules/budget/budget-models';
import budgetService from 'modules/budget/budget-service';
import type { MessageKey } from 'modules/language/language-en';
import { t } from 'modules/language/language-service';
import BudgetCurveComponent from 'pages/budget/budget-curve/budget-curve';
import BudgetLoadingComponent from 'pages/budget/budget-loading/budget-loading';
import type { JSX } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { readList, writeList } from 'utils/filters';

/**
 * @constant ACCENT
 * @description The colour of the period's curve and of the habits' bars.
 */
const ACCENT = '#56616F';

/**
 * @constant ACCENT_LIGHT
 * @description The colour of what was paid in person.
 */
const ACCENT_LIGHT = '#C3C9D2';

/**
 * @constant MISCELLANEOUS
 * @description The category that always comes last, whatever it spent.
 */
const MISCELLANEOUS = 'administrative';

/**
 * @constant MAX_MONTH_TICKS
 * @description How many months the curve names under its plot at most, when it runs month by month.
 */
const MAX_MONTH_TICKS = 8;

/**
 * @constant PERIOD_NAMES
 * @description What each span is called in the period control.
 */
const PERIOD_NAMES: Readonly<Record<Period, MessageKey>> = {
    month: 'stats.month',
    year: 'stats.year',
    all: 'stats.all'
};

/**
 * @interface ShownPeriod
 * @description The period the tab shows, as read from the address
 */
interface ShownPeriod {
    period: Period; /*!< The span covered */
    month: Date; /*!< The first day of the month shown, the current one when another span is shown */
    year: number; /*!< The year shown, the current one when another span is shown */
    categories: string[]; /*!< The categories picked, none for every category */
}

/**
 * @interface CategoryShare
 * @description What a category spent over the period
 */
interface CategoryShare {
    category: Category; /*!< The category */
    spent: number; /*!< Euros spent */
}

/**
 * @function isPeriod
 * @description Whether a value from the address names a span.
 */
function isPeriod(value: Maybe<string>): value is Period {
    return PERIODS.some((period) => period === value);
}

/**
 * @function shownPeriod
 * @description The period the address asks for: the span, then the month or the year, never later than the current
 * one, and the categories picked.
 */
function shownPeriod(params: URLSearchParams, now: Date): ShownPeriod {
    const period = params.get('period');
    const month = parseMonthKey(params.get('month') ?? '');
    const year = Number(params.get('year') ?? Number.NaN);
    const current = monthStart(now);

    return {
        period: isPeriod(period) ? period : 'month',
        month: month !== null && month.getTime() <= current.getTime() ? month : current,
        year: Number.isInteger(year) && year > 1970 && year <= now.getFullYear() ? year : now.getFullYear(),
        categories: readList(params, 'category')
    };
}

/**
 * @function anchorOf
 * @description The month or the year the server is asked about.
 */
function anchorOf(shown: ShownPeriod): string {
    return shown.period !== 'year' ? monthKey(shown.month) : String(shown.year);
}

/**
 * @function historyPath
 * @description The Operations tab filtered on a category and on the days of the period, so a category opened here lists
 * the operations it adds up.
 */
function historyPath(categoryId: string, figures: StatisticsFigures): string {
    const params = new URLSearchParams({ category: categoryId, from: figures.from, to: figures.to });

    return `/budget/history?${params.toString()}`;
}

/**
 * @function sharesOf
 * @description The categories that spent over the period, the largest first and Miscellaneous last.
 */
function sharesOf(figures: StatisticsFigures, categories: readonly Category[]): CategoryShare[] {
    const shares = categoriesOf(categories).map((category) => ({ category, spent: figures.byCategory[category.id] ?? 0 })).filter((share) => share.spent > 0);

    return shares.toSorted((left, right) => Number(left.category.id === MISCELLANEOUS) - Number(right.category.id === MISCELLANEOUS) || right.spent - left.spent);
}

/**
 * @function dateOf
 * @description The date of a day or a month written by the server, the first of the month for a month.
 */
function dateOf(key: string): Date {
    return (key.length !== 7 ? parseDayKey(key) : parseMonthKey(key)) ?? new Date();
}

/**
 * @function previousName
 * @description The period before, as a sentence names it: the month before, or the year before.
 */
function previousName(shown: ShownPeriod): string {
    return shown.period !== 'month' ? String(shown.year - 1) : monthInSentence(shiftMonth(shown.month, -1));
}

/**
 * @function spentLabel
 * @description What the period's total is called: this month, this year, in another month or year, or since the first
 * operation.
 */
function spentLabel(shown: ShownPeriod, figures: StatisticsFigures): string {
    if (shown.period === 'all') {
        return t('stats.spentSince', { period: `${monthInSentence(dateOf(figures.from))} ${dateOf(figures.from).getFullYear()}` });
    }

    if (shown.period === 'year') {
        return figures.isUnderWay ? t('stats.spentThisYear') : t('stats.spentIn', { period: String(shown.year) });
    }

    return figures.isUnderWay ? t('stats.spentThisMonth') : t('stats.spentIn', { period: monthInSentence(shown.month) });
}

/**
 * @function monthTicks
 * @description The months named under a curve that runs month by month: every one when there is room, else one in
 * so many counted back from the last.
 */
function monthTicks(count: number): number[] {
    const every = Math.max(1, Math.ceil(count / MAX_MONTH_TICKS));

    return Array.from({ length: count }, (_, index) => index).filter((index) => (count - 1 - index) % every === 0);
}

/**
 * @interface ComparisonComponentProps
 * @description What the line under the total compares
 */
interface ComparisonComponentProps {
    shown: ShownPeriod; /*!< The period shown */
    figures: StatisticsFigures; /*!< Its figures */
}

/**
 * @function ComparisonComponent
 * @description How the period compares with the period before, by the same day while it is under way: the difference
 * with its sign, red for more and green for less. Nothing for everything, which has no period before.
 *
 * @param {ComparisonComponentProps} props The properties of the component
 */
function ComparisonComponent(props: ComparisonComponentProps): Maybe<JSX.Element> {
    if (props.figures.previous === null) {
        return null;
    }

    const difference = props.figures.spent - props.figures.previous.spent;
    const period = previousName(props.shown);

    if (Math.round(difference) === 0) {
        return <p className='mt-1 text-[14px] text-ink-secondary'>{t(props.figures.isUnderWay ? 'stats.sameAsSameDay' : 'stats.sameAs', { period })}</p>;
    }

    return (
        <p className='mt-1 text-[14px] text-ink-secondary'>
            <span className={`font-semibold tabular-nums ${differenceColor(difference)}`}>{signedEuro(difference)}</span> {t(props.figures.isUnderWay ? 'stats.versusSameDay' : 'stats.versus', { period })}
        </p>
    );
}

/**
 * @interface EvolutionCardComponentProps
 * @description What the evolution card shows
 */
interface EvolutionCardComponentProps {
    shown: ShownPeriod; /*!< The period shown */
    figures: StatisticsFigures; /*!< Its figures */
    title: string; /*!< The period's name */
}

/**
 * @function EvolutionCardComponent
 * @description The period's total against the period before, and its spending step by step since its start: day by day
 * in a month, month by month otherwise.
 *
 * @param {EvolutionCardComponentProps} props The properties of the component
 */
function EvolutionCardComponent(props: EvolutionCardComponentProps): JSX.Element {
    const { shown, figures } = props;
    const isMonth = shown.period === 'month';
    const points = figures.points;
    const ticks = isMonth ? [0, 7, 14, 21, points.length - 1] : monthTicks(points.length);
    const currentLabel = isMonth ? monthTitle(shown.month) : String(shown.year);

    /**
     * @function tickOf
     * @description A step's short name under the plot: its day, or its month.
     */
    const tickOf = (index: number): string => (isMonth ? String(index + 1) : monthShort(dateOf(points[index]?.key ?? '')));

    /**
     * @function titleOf
     * @description A step's full name in the tooltip: its date, or its month and year.
     */
    const titleOf = (index: number): string => (isMonth ? dayShort(dateOf(points[index]?.key ?? '')) : monthWithYear(dateOf(points[index]?.key ?? '')));

    return (
        <section className='card flex flex-col p-6 sm:p-8 xl:col-span-2'>
            <p className='text-[14px] font-medium text-ink-secondary'>{spentLabel(shown, figures)}</p>
            <p className='mt-1 text-[40px] font-semibold leading-none tracking-tight tabular-nums'>{euro(figures.spent)}</p>
            <ComparisonComponent shown={shown} figures={figures} />
            <div className='mt-6 flex flex-1 flex-col'>
                <BudgetCurveComponent points={points} ticks={ticks} tickOf={tickOf} titleOf={titleOf} stepLabel={isMonth ? t('stats.thatDay') : t('stats.thatMonth')} currentLabel={shown.period !== 'all' ? currentLabel : t('stats.spent')} previousLabel={shown.period !== 'month' ? String(shown.year - 1) : monthTitle(shiftMonth(shown.month, -1))} label={t('stats.curveLabel', { period: props.title, total: euro(figures.spent) })} color={ACCENT} />
            </div>
        </section>
    );
}

/**
 * @interface SplitCardComponentProps
 * @description What the breakdown card shows
 */
interface SplitCardComponentProps {
    figures: StatisticsFigures; /*!< The period's figures */
    shares: CategoryShare[]; /*!< The categories that spent, in order */
}

/**
 * @function SplitCardComponent
 * @description The period's spending shared out among the categories: a ring and a row per category with its share
 * and its amount. A row opens the category's operations of the period.
 *
 * @param {SplitCardComponentProps} props The properties of the component
 */
function SplitCardComponent(props: SplitCardComponentProps): JSX.Element {
    const navigate = useNavigate();
    const slices = props.shares.map((share) => ({ key: share.category.id, value: share.spent, color: hexColor(share.category.colorHex) }));
    const count = props.shares.length !== 1 ? t('stats.categoryCount', { count: String(props.shares.length) }) : t('stats.oneCategory');

    return (
        <section className='card p-6 sm:p-8'>
            <h2 className='text-[20px] font-semibold tracking-tight'>{t('stats.split')}</h2>
            <p className='mt-1 text-[13px] text-ink-secondary'>{t('stats.splitNote')}</p>
            {props.shares.length === 0 && (
                <div className='mt-4'>
                    <EmptyStateComponent message={t('stats.noSpending')} />
                </div>
            )}
            {props.shares.length > 0 && (
                <div className='mt-6 flex flex-col items-center gap-6 md:flex-row xl:flex-col'>
                    <DonutComponent slices={slices} size={190} label={t('stats.splitLabel')}>
                        <span className='text-[24px] font-semibold tracking-tight tabular-nums'>{euro(props.figures.spent)}</span>
                        <span className='text-[12px] text-ink-tertiary'>{count}</span>
                    </DonutComponent>
                    <div className='w-full flex-1'>
                        {props.shares.map((share) => (
                            <button key={share.category.id} type='button' onClick={() => navigate(historyPath(share.category.id, props.figures))} className='-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-xl px-3 py-2 text-left pressable'>
                                <span className='h-2.5 w-2.5 shrink-0 rounded-full' style={{ backgroundColor: hexColor(share.category.colorHex) }} />
                                <span className='min-w-0 flex-1 truncate text-[15px]'>{categoryName(share.category)}</span>
                                <span className='w-12 text-right text-[13px] text-ink-tertiary tabular-nums'>{percent(share.spent / Math.max(props.figures.spent, 1))}</span>
                                <span className='w-20 text-right text-[15px] font-semibold tabular-nums'>{euro(share.spent)}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

/**
 * @interface FigureComponentProps
 * @description One figure of the glance card
 */
interface FigureComponentProps {
    icon: LucideIcon; /*!< Its glyph */
    label: string; /*!< Its label */
    value: string; /*!< Its figure */
    note?: string; /*!< A line under the label */
}

/**
 * @function FigureComponent
 * @description One figure of the glance card, as a row like the largest expenses': a slate tile, the label with its
 * note under it, and the figure on the right.
 *
 * @param {FigureComponentProps} props The properties of the component
 */
function FigureComponent(props: FigureComponentProps): JSX.Element {
    return (
        <div className='flex items-center gap-3 py-2'>
            <IconTileComponent icon={props.icon} color={ACCENT} size={34} />
            <span className='min-w-0 flex-1'>
                <span className='block truncate text-[15px] font-medium'>{props.label}</span>
                {props.note !== undefined && <span className='block truncate text-[12px] text-ink-tertiary'>{props.note}</span>}
            </span>
            <span className='text-[15px] font-semibold tabular-nums'>{props.value}</span>
        </div>
    );
}

/**
 * @interface GlanceCardComponentProps
 * @description What the glance card shows
 */
interface GlanceCardComponentProps {
    shown: ShownPeriod; /*!< The period shown */
    figures: StatisticsFigures; /*!< Its figures */
}

/**
 * @function GlanceCardComponent
 * @description The period in four figures: how many operations against the period before, what a day and an operation
 * cost on average, and the day that cost the most.
 *
 * @param {GlanceCardComponentProps} props The properties of the component
 */
function GlanceCardComponent(props: GlanceCardComponentProps): JSX.Element {
    const { figures } = props;
    const hasOperations = figures.operationCount > 0;
    const previous = figures.previous;
    const busiest = figures.busiestDay;
    const count = previous !== null ? t(figures.isUnderWay ? 'stats.previousCountSameDay' : 'stats.previousCount', { count: String(previous.operationCount), period: previousName(props.shown) }) : undefined;

    return (
        <section className='card p-6 sm:p-8'>
            <h2 className='text-[20px] font-semibold tracking-tight'>{t('stats.glance')}</h2>
            <p className='mt-1 text-[13px] text-ink-secondary'>{t('stats.glanceNote')}</p>
            <div className='mt-3'>
                <FigureComponent icon={Receipt} label={t('stats.operations')} value={String(figures.operationCount)} note={count} />
                <FigureComponent icon={CalendarDays} label={t('stats.perDay')} value={hasOperations ? euro(figures.spent / Math.max(1, figures.dayCount)) : '•'} note={t('stats.onAverage')} />
                <FigureComponent icon={Tag} label={t('stats.perOperation')} value={hasOperations ? euro(figures.spent / figures.operationCount) : '•'} note={t('stats.onAverage')} />
                <FigureComponent icon={Flame} label={t('stats.busiestDay')} value={busiest !== null ? euro(busiest.spent) : '•'} note={busiest !== null ? dayShort(dateOf(busiest.day)) : undefined} />
            </div>
        </section>
    );
}

/**
 * @interface LargestCardComponentProps
 * @description What the largest expenses card shows
 */
interface LargestCardComponentProps {
    figures: StatisticsFigures; /*!< The period's figures */
    categories: readonly Category[]; /*!< The categories, for their icons */
}

/**
 * @function LargestCardComponent
 * @description The period's costliest operations, the costliest first.
 *
 * @param {LargestCardComponentProps} props The properties of the component
 */
function LargestCardComponent(props: LargestCardComponentProps): JSX.Element {
    const categories = categoriesOf(props.categories);
    const withYear = props.figures.period === 'all';

    return (
        <section className='card p-6 sm:p-8'>
            <h2 className='text-[20px] font-semibold tracking-tight'>{t('stats.largest')}</h2>
            <p className='mt-1 text-[13px] text-ink-secondary'>{t('stats.largestNote')}</p>
            {props.figures.largest.length === 0 && (
                <div className='mt-4'>
                    <EmptyStateComponent message={t('stats.noSpending')} />
                </div>
            )}
            <div className='mt-3'>
                {props.figures.largest.map((entry) => {
                    const category = categories.find((candidate) => candidate.id === entry.categoryId);
                    const date = dateOf(entry.day);

                    return (
                        <div key={entry.id} className='flex items-center gap-3 py-2'>
                            {category !== undefined && <CategoryIconComponent category={category} size={34} />}
                            <span className='min-w-0 flex-1'>
                                <span className='block truncate text-[15px] font-medium'>{entry.name}</span>
                                <span className='block text-[12px] text-ink-tertiary'>{withYear ? `${dayShort(date)} ${date.getFullYear()}` : dayShort(date)}</span>
                            </span>
                            <span className='text-[15px] font-semibold tabular-nums'>{euroPrecise(entry.spent)}</span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

/**
 * @interface HabitsCardComponentProps
 * @description What the habits card shows
 */
interface HabitsCardComponentProps {
    figures: StatisticsFigures; /*!< The period's figures */
}

/**
 * @function HabitsCardComponent
 * @description What each weekday of the period cost on average, the costliest darker, and the share paid online,
 * recurring operations left out.
 *
 * @param {HabitsCardComponentProps} props The properties of the component
 */
function HabitsCardComponent(props: HabitsCardComponentProps): JSX.Element {
    const { figures } = props;
    const busiest = Math.max(1, ...figures.weekdays.map((entry) => entry.average));
    const paid = figures.online + figures.inPerson;
    const onlineShare = paid > 0 ? figures.online / paid : 0;

    return (
        <section className='card p-6 sm:p-8 md:col-span-2 wide:col-span-1'>
            <h2 className='text-[20px] font-semibold tracking-tight'>{t('stats.habits')}</h2>
            <p className='mt-1 text-[13px] text-ink-secondary'>{t('stats.habitsNote')}</p>
            <div className='mt-4 flex flex-col gap-1.5'>
                {figures.weekdays.map((entry) => (
                    <div key={entry.weekday} className='flex items-center gap-3 text-[13px]'>
                        <span className='w-10 text-ink-secondary'>{weekdayShort(entry.weekday)}</span>
                        <span className='h-2 flex-1 overflow-hidden rounded-full bg-fill'>
                            <span className='block h-full rounded-full' style={{ width: `${(entry.average / busiest) * 100}%`, backgroundColor: ACCENT, opacity: entry.average !== busiest ? 0.55 : 1 }} />
                        </span>
                        <span className='w-14 text-right font-medium tabular-nums'>{euro(entry.average)}</span>
                    </div>
                ))}
            </div>
            <h3 className='mt-6 text-[13px] font-semibold text-ink-secondary'>{t('stats.howPaid')}</h3>
            <div className='mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-fill'>
                {paid > 0 && <span className='h-full' style={{ width: `${onlineShare * 100}%`, backgroundColor: ACCENT }} />}
                {paid > 0 && <span className='h-full flex-1' style={{ backgroundColor: ACCENT_LIGHT }} />}
            </div>
            <div className='mt-2 flex justify-between text-[13px]'>
                <span className='flex items-center gap-1.5'><Globe size={14} className='text-accent' />{t('stats.online')} <span className='font-semibold tabular-nums'>{percent(onlineShare)}</span></span>
                <span className='flex items-center gap-1.5'><MapPin size={14} className='text-ink-tertiary' />{t('stats.inPerson')} <span className='font-semibold tabular-nums'>{paid > 0 ? percent(1 - onlineShare) : percent(0)}</span></span>
            </div>
        </section>
    );
}

/**
 * @interface MonthsCardComponentProps
 * @description What the month by month card shows
 */
interface MonthsCardComponentProps {
    figures: StatisticsFigures; /*!< The period's figures */
}

/**
 * @function MonthsCardComponent
 * @description What each of the twelve months up to the period's end spent, against the average of the finished ones.
 *
 * @param {MonthsCardComponentProps} props The properties of the component
 */
function MonthsCardComponent(props: MonthsCardComponentProps): JSX.Element {
    const finished = props.figures.months.filter((entry) => !entry.isCurrent);
    const average = finished.length !== 0 ? finished.reduce((total, entry) => total + entry.spent, 0) / finished.length : null;
    const labels: MonthBarsLabels = { spent: t('stats.spent'), budget: '', average: t('stats.average'), partial: t('stats.partial') };
    const bars: MonthBar[] = props.figures.months.map((entry) => ({ key: entry.month, label: monthShort(dateOf(entry.month)), title: monthWithYear(dateOf(entry.month)), value: entry.spent, marker: null, isPartial: entry.isCurrent }));

    return (
        <section className='card p-6 sm:p-8'>
            <h2 className='text-[20px] font-semibold tracking-tight'>{t('stats.months')}</h2>
            <p className='mt-1 text-[13px] text-ink-secondary'>{t('stats.monthsNote')}</p>
            <div className='mt-5'>
                <MonthBarsComponent bars={bars} average={average} labels={labels} formatAmount={euro} />
            </div>
        </section>
    );
}

/**
 * @interface StatisticsContentComponentProps
 * @description What the tab shows once the figures are read
 */
interface StatisticsContentComponentProps {
    shown: ShownPeriod; /*!< The period shown */
    figures: StatisticsFigures; /*!< Its figures */
    title: string; /*!< The period's name */
}

/**
 * @function StatisticsContentComponent
 * @description The cards of the tab: the evolution and the breakdown, then the glance, the largest expenses and the
 * habits, then the months.
 *
 * @param {StatisticsContentComponentProps} props The properties of the component
 */
function StatisticsContentComponent(props: StatisticsContentComponentProps): JSX.Element {
    const document = useDocument();
    const shares = sharesOf(props.figures, document.categories);

    return (
        <>
            <div className='mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3'>
                <EvolutionCardComponent shown={props.shown} figures={props.figures} title={props.title} />
                <SplitCardComponent figures={props.figures} shares={shares} />
            </div>
            <div className='mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 wide:grid-cols-3'>
                <GlanceCardComponent shown={props.shown} figures={props.figures} />
                <LargestCardComponent figures={props.figures} categories={document.categories} />
                <HabitsCardComponent figures={props.figures} />
            </div>
            <div className='mt-5'>
                <MonthsCardComponent figures={props.figures} />
            </div>
        </>
    );
}

/**
 * @interface PeriodControlComponentProps
 * @description The period control's state
 */
interface PeriodControlComponentProps {
    period: Period; /*!< The span shown */
    onChange: (period: Period) => void; /*!< Called with the span picked */
}

/**
 * @function PeriodControlComponent
 * @description A segmented control picking the span: a month, a year or everything.
 *
 * @param {PeriodControlComponentProps} props The properties of the component
 */
function PeriodControlComponent(props: PeriodControlComponentProps): JSX.Element {
    return (
        <div className='flex h-8 shrink-0 rounded-full bg-fill-strong/80 p-0.5' role='group' aria-label={t('stats.periods')}>
            {PERIODS.map((period) => (
                <button key={period} type='button' aria-pressed={period === props.period} onClick={() => props.onChange(period)} className={`rounded-full px-3.5 text-[14px] font-medium transition ${period !== props.period ? 'text-ink-secondary hover:text-ink' : 'bg-white text-ink shadow-control'}`}>
                    {t(PERIOD_NAMES[period])}
                </button>
            ))}
        </div>
    );
}

/**
 * @function BudgetStatisticsComponent
 * @description The Statistics tab: what a month, a year or everything spent for the categories picked, as the server
 * works it out, read again whenever the budget changes. The span, the month or the year and the categories live in the
 * address, so the view survives a reload; the arrows step to the month or the year before and after, never past the
 * current one.
 */
function BudgetStatisticsComponent(): JSX.Element {
    const document = useDocument();
    const [params, setParams] = useSearchParams();
    const now = new Date();
    const shown = shownPeriod(params, now);
    const anchor = anchorOf(shown);
    const key = JSON.stringify([shown.period, anchor, shown.categories]);
    const { data, error } = useServerData(async () => await budgetService.statistics(shown.period, anchor, shown.categories), key);
    const canGoForward = shown.period !== 'year' ? shown.month.getTime() < monthStart(now).getTime() : shown.year < now.getFullYear();
    const options = categoriesOf(document.categories).map((category) => ({ value: category.id, label: categoryName(category) }));
    const figures = data;
    let title = monthWithYear(shown.month);

    if (shown.period === 'year') {
        title = String(shown.year);
    }

    if (shown.period === 'all') {
        title = figures !== null ? t('stats.sinceTitle', { period: `${monthInSentence(dateOf(figures.from))} ${dateOf(figures.from).getFullYear()}` }) : t('stats.all');
    }

    /**
     * @function update
     * @description Writes the view in the address, leaving out what is the default: the month span, the current month
     * or year, every category.
     */
    const update = (next: ShownPeriod): void => {
        const written = new URLSearchParams();

        if (next.period !== 'month') {
            written.set('period', next.period);
        }

        if (next.period === 'month' && next.month.getTime() !== monthStart(now).getTime()) {
            written.set('month', monthKey(next.month));
        }

        if (next.period === 'year' && next.year !== now.getFullYear()) {
            written.set('year', String(next.year));
        }

        setParams(writeList(written, 'category', next.categories), { replace: true });
    };

    /**
     * @function step
     * @description Shows the month or the year before or after.
     */
    const step = (direction: number): void => {
        update(shown.period !== 'year' ? { ...shown, month: shiftMonth(shown.month, direction) } : { ...shown, year: shown.year + direction });
    };

    const arrows = shown.period !== 'all' ? (
        <>
            <button type='button' aria-label={t('stats.previous')} onClick={() => step(-1)} className='flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-control transition hover:bg-fill'>
                <ChevronLeft size={19} strokeWidth={2.4} />
            </button>
            <button type='button' aria-label={t('stats.next')} disabled={!canGoForward} onClick={() => step(1)} className='flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-control transition hover:bg-fill disabled:opacity-35 disabled:hover:bg-white'>
                <ChevronRight size={19} strokeWidth={2.4} />
            </button>
        </>
    ) : undefined;
    const heading = shown.period !== 'month' ? title : <>{monthTitle(shown.month)} <span className='font-normal text-ink-tertiary'>{shown.month.getFullYear()}</span></>;

    return (
        <div className='animate-rise'>
            <PageHeaderComponent trailing={arrows}>
                <p className='eyebrow'>{t('stats.eyebrow')}</p>
                <h1 className='mt-1 whitespace-nowrap text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]'>{heading}</h1>
            </PageHeaderComponent>

            <FilterChipsComponent className='mt-5' label={t('stats.categories')} allLabel={t('stats.allCategories')} options={options} selected={shown.categories} onChange={(categories) => update({ ...shown, categories })} leading={<PeriodControlComponent period={shown.period} onChange={(period) => update({ ...shown, period })} />} />

            {figures !== null ? <StatisticsContentComponent shown={shown} figures={figures} title={title} /> : <BudgetLoadingComponent error={error} />}
        </div>
    );
}

export default BudgetStatisticsComponent;
