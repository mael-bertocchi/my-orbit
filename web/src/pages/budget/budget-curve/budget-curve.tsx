import { niceStep, useSize } from 'utils/charts';
import type { Maybe } from 'models';
import { shiftMonth } from 'modules/budget/budget-dates';
import { dayShort, euro, monthTitle } from 'modules/budget/budget-formatting';
import type { DaySpend } from 'modules/budget/budget-models';
import { t } from 'modules/language/language-service';
import { useState, type JSX, type PointerEvent } from 'react';

/**
 * @constant MIN_HEIGHT
 * @description The chart's least height, in pixels; it grows to fill the room its card gives it.
 */
const MIN_HEIGHT = 240;

/**
 * @constant PADDING
 * @description The room around the plot: the amounts on the left, the days below.
 */
const PADDING = { top: 10, right: 10, bottom: 24, left: 52 };

/**
 * @constant PREVIOUS
 * @description The colour of the month before's line, drawn behind.
 */
const PREVIOUS = '#B8BCC4';

/**
 * @constant GRID
 * @description The colour of the grid.
 */
const GRID = '#E8E8ED';

/**
 * @constant MUTED
 * @description The colour of the axes' words and of the budget's line.
 */
const MUTED = '#86868B';

/**
 * @constant TOOLTIP_WIDTH
 * @description The tooltip's width, in pixels.
 */
const TOOLTIP_WIDTH = 190;

/**
 * @interface CurvePoint
 * @description A point of a line, in pixels.
 */
interface CurvePoint {
    x: number; /*!< Across the plot */
    y: number; /*!< Up the plot */
}

/**
 * @function linePath
 * @description The SVG path through points, in order.
 */
function linePath(points: readonly CurvePoint[]): string {
    return points.map((point, index) => `${index !== 0 ? 'L' : 'M'}${point.x},${point.y}`).join(' ');
}

/**
 * @function signedEuro
 * @description An amount with its sign, so a difference never rests on colour alone.
 */
function signedEuro(amount: number): string {
    const rounded = Math.round(amount);

    if (rounded === 0) {
        return euro(0);
    }

    return `${rounded > 0 ? '+' : '−'}${euro(Math.abs(amount))}`;
}

/**
 * @function differenceColor
 * @description How a difference with the month before reads: spending more red, spending less green.
 */
function differenceColor(amount: number): string {
    if (Math.round(amount) === 0) {
        return 'text-ink';
    }

    return amount > 0 ? 'text-negative-text' : 'text-positive-text';
}

/**
 * @interface TooltipPlace
 * @description Where the tooltip goes, in pixels from the plot's top left corner.
 */
interface TooltipPlace {
    left: number; /*!< Its left edge */
    isAbove: boolean; /*!< Whether it floats above the plot, when it fits on neither side of the day read */
}

/**
 * @function tooltipPlace
 * @description Where the tooltip goes: beside the day read, before it past the middle and after it otherwise, or on
 * whichever side it fits, so it hides neither the lines at that day nor the amounts. On a chart too narrow for either
 * side, as on a phone, it floats above the plot, centred on the day.
 *
 * @param {number} dayX Where the day sits across the chart.
 * @param {number} width The chart's width.
 *
 * @returns {TooltipPlace} Where it goes.
 */
function tooltipPlace(dayX: number, width: number): TooltipPlace {
    const before = dayX - TOOLTIP_WIDTH - 12;
    const after = dayX + 12;
    const fitsBefore = before >= PADDING.left;
    const fitsAfter = after + TOOLTIP_WIDTH <= width;

    if (fitsBefore && (dayX > width / 2 || !fitsAfter)) {
        return { left: before, isAbove: false };
    }

    if (fitsAfter) {
        return { left: after, isAbove: false };
    }

    return { left: Math.min(Math.max(dayX - TOOLTIP_WIDTH / 2, 0), Math.max(0, width - TOOLTIP_WIDTH)), isAbove: true };
}

/**
 * @interface TooltipRowComponentProps
 * @description Properties of one figure of the tooltip
 */
interface TooltipRowComponentProps {
    label: string; /*!< What the figure is */
    value: string; /*!< The figure */
    swatch?: string; /*!< The colour of the line it reads, if any */
    valueClass?: string; /*!< The figure's colour, when not the ink's */
}

/**
 * @function TooltipRowComponent
 * @description One figure of the tooltip, with the colour of the line it reads.
 *
 * @param {TooltipRowComponentProps} props The properties of the component
 */
function TooltipRowComponent(props: TooltipRowComponentProps): JSX.Element {
    return (
        <span className='flex items-center justify-between gap-3'>
            <span className='flex items-center gap-1.5 text-ink-secondary'>
                {props.swatch !== undefined && <span className='h-2 w-2 rounded-full' style={{ backgroundColor: props.swatch }} />}
                {props.label}
            </span>
            <span className={`font-semibold tabular-nums ${props.valueClass ?? ''}`}>{props.value}</span>
        </span>
    );
}

/**
 * @interface BudgetCurveComponentProps
 * @description What the month's curve draws
 */
interface BudgetCurveComponentProps {
    month: Date; /*!< The first day of the month */
    days: DaySpend[]; /*!< Each day of the month, as the server worked it out */
    limit: number; /*!< The month's budget, drawn as a dashed line when above 0 */
    color: string; /*!< The month's line colour */
}

/**
 * @function BudgetCurveComponent
 * @description What the month spent since the 1st, day by day, over the same days of the month before drawn behind, and
 * the budget as a dashed line. Hovering or touching a day reads what it spent, both months' totals by then, and the
 * difference between them. In the current month the line stops at today, the month before going on to its end.
 *
 * @param {BudgetCurveComponentProps} props The properties of the component
 */
function BudgetCurveComponent(props: BudgetCurveComponentProps): JSX.Element {
    const [reference, { width, height }] = useSize();
    const [hovered, setHovered] = useState<Maybe<number>>(null);

    const previousMonth = shiftMonth(props.month, -1);
    const shown = props.days.filter((entry) => entry.total !== null);
    const peak = Math.max(1, props.limit, ...props.days.map((entry) => Math.max(entry.total ?? 0, entry.previousTotal)));
    const step = niceStep(peak);
    const top = step * Math.max(1, Math.ceil((peak * 1.05) / step));
    const plotWidth = Math.max(0, width - PADDING.left - PADDING.right);
    const plotHeight = Math.max(0, height - PADDING.top - PADDING.bottom);
    const bottom = PADDING.top + plotHeight;
    const grid = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
    const lastDay = props.days.length;
    const ticks = [1, 8, 15, 22, lastDay];

    /**
     * @function x
     * @description Where a day sits across the plot.
     */
    const x = (day: number): number => PADDING.left + ((day - 1) / Math.max(1, lastDay - 1)) * plotWidth;

    /**
     * @function y
     * @description Where an amount sits up the plot.
     */
    const y = (amount: number): number => bottom - (amount / top) * plotHeight;

    /**
     * @function pick
     * @description Reads the day under the pointer.
     */
    const pick = (event: PointerEvent<HTMLDivElement>): void => {
        const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
        const day = Math.round(((left - PADDING.left) / Math.max(1, plotWidth)) * (lastDay - 1)) + 1;

        setHovered(Math.min(lastDay, Math.max(1, day)));
    };

    /**
     * @function leave
     * @description Forgets the hovered day once the mouse leaves the plot. A finger lifting leaves it too, so a touched
     * day stays read until another is touched.
     */
    const leave = (event: PointerEvent<HTMLDivElement>): void => {
        if (event.pointerType !== 'mouse') {
            return;
        }

        setHovered(null);
    };

    const currentPoints = shown.map((entry) => ({ x: x(entry.day), y: y(entry.total ?? 0) }));
    const previousPoints = props.days.map((entry) => ({ x: x(entry.day), y: y(entry.previousTotal) }));
    const area = currentPoints.length > 1 ? `${linePath(currentPoints)} L${currentPoints.at(-1)?.x ?? 0},${bottom} L${x(1)},${bottom} Z` : '';
    const entry = hovered !== null ? props.days[hovered - 1] ?? null : null;
    const latest = shown.at(-1) ?? null;
    const place = entry !== null ? tooltipPlace(x(entry.day), width) : null;
    const label = latest !== null ? t('budget.curveLabel', { month: monthTitle(props.month), current: euro(latest.total ?? 0), previous: euro(latest.previousTotal), previousMonth: monthTitle(previousMonth) }) : monthTitle(props.month);

    return (
        <div className='flex w-full flex-1 flex-col'>
            <div ref={reference} className='relative w-full flex-1 touch-pan-y' style={{ minHeight: MIN_HEIGHT }} onPointerDown={pick} onPointerMove={pick} onPointerLeave={leave}>
                {width > 0 && (
                    <svg width={width} height={height} role='img' aria-label={label} className='absolute inset-0'>
                        {grid.map((amount) => (
                            <g key={amount}>
                                <line x1={PADDING.left} x2={width - PADDING.right} y1={y(amount)} y2={y(amount)} stroke={GRID} strokeWidth='1' />
                                <text x={PADDING.left - 8} y={y(amount) + 4} textAnchor='end' fontSize='11' fill={MUTED}>{euro(amount)}</text>
                            </g>
                        ))}
                        {ticks.map((day) => (
                            <text key={day} x={x(day)} y={height - 6} textAnchor='middle' fontSize='11' fill={MUTED}>{day}</text>
                        ))}
                        {props.limit > 0 && <line x1={PADDING.left} x2={width - PADDING.right} y1={y(props.limit)} y2={y(props.limit)} stroke={MUTED} strokeWidth='1.5' strokeDasharray='4 4' />}
                        {entry !== null && <line x1={x(entry.day)} x2={x(entry.day)} y1={PADDING.top} y2={bottom} stroke={GRID} strokeWidth='1.5' />}
                        <path d={linePath(previousPoints)} fill='none' stroke={PREVIOUS} strokeWidth='2' strokeLinejoin='round' strokeLinecap='round' />
                        {area !== '' && <path d={area} fill={props.color} fillOpacity='0.08' />}
                        <path d={linePath(currentPoints)} fill='none' stroke={props.color} strokeWidth='2.5' strokeLinejoin='round' strokeLinecap='round' />
                        {latest !== null && entry === null && <circle cx={x(latest.day)} cy={y(latest.total ?? 0)} r='4' fill={props.color} stroke='white' strokeWidth='2' />}
                        {entry !== null && <circle cx={x(entry.day)} cy={y(entry.previousTotal)} r='4' fill={PREVIOUS} stroke='white' strokeWidth='2' />}
                        {entry !== null && entry.total !== null && <circle cx={x(entry.day)} cy={y(entry.total)} r='4' fill={props.color} stroke='white' strokeWidth='2' />}
                    </svg>
                )}
                {entry !== null && place !== null && (
                    <div className={`pointer-events-none absolute z-10 flex flex-col gap-0.5 rounded-xl bg-white px-3 py-1.5 text-[12px] shadow-card ring-1 ring-hairline ${place.isAbove ? 'bottom-full' : 'top-0'}`} style={{ left: place.left, width: TOOLTIP_WIDTH }}>
                        <span className='font-semibold'>{dayShort(new Date(props.month.getFullYear(), props.month.getMonth(), entry.day))}</span>
                        {entry.spent !== null && <TooltipRowComponent label={t('budget.thatDay')} value={euro(entry.spent)} />}
                        {entry.total !== null && <TooltipRowComponent label={monthTitle(props.month)} value={euro(entry.total)} swatch={props.color} />}
                        <TooltipRowComponent label={monthTitle(previousMonth)} value={euro(entry.previousTotal)} swatch={PREVIOUS} />
                        {entry.total !== null && <TooltipRowComponent label={t('budget.difference')} value={signedEuro(entry.total - entry.previousTotal)} valueClass={differenceColor(entry.total - entry.previousTotal)} />}
                    </div>
                )}
            </div>
        </div>
    );
}

export default BudgetCurveComponent;
