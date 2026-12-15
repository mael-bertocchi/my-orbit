import { niceStep, useSize } from 'utils/charts';
import type { Maybe } from 'models';
import { differenceColor, euro, signedEuro } from 'modules/budget/budget-formatting';
import type { StatisticsPoint } from 'modules/budget/budget-models';
import { t } from 'modules/language/language-service';
import { useState, type JSX, type PointerEvent } from 'react';

/**
 * @constant MIN_HEIGHT
 * @description The chart's least height, in pixels; it grows to fill the room its card gives it.
 */
const MIN_HEIGHT = 240;

/**
 * @constant PADDING
 * @description The room around the plot: the amounts on the left, the steps below.
 */
const PADDING = { top: 10, right: 10, bottom: 24, left: 52 };

/**
 * @constant PREVIOUS
 * @description The colour of the period before's line, drawn behind.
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
 * @description Properties of the evolution curve
 */
interface BudgetCurveComponentProps {
    points: StatisticsPoint[]; /*!< Each step, as the server worked it out */
    ticks: number[]; /*!< The steps named under the plot, by index */
    tickOf: (index: number) => string; /*!< The short name of a step, under the plot */
    titleOf: (index: number) => string; /*!< The full name of a step, in the tooltip */
    stepLabel: string; /*!< What a step spent is called in the tooltip: that day, that month */
    currentLabel: string; /*!< The period's name, in the tooltip */
    previousLabel: string; /*!< The period before's name, in the tooltip */
    label: string; /*!< What the chart says, for those who can't see it */
    color: string; /*!< The period's line colour */
}

/**
 * @function BudgetCurveComponent
 * @description What a period spent step by step since its start, against the period before by the same step, drawn
 * behind when there is one. Hovering or touching a step reads its figures in a tooltip, in a column beside the step, or
 * above the plot when it fits on neither side. It fills the height its card gives it.
 *
 * @param {BudgetCurveComponentProps} props The properties of the component
 */
function BudgetCurveComponent(props: BudgetCurveComponentProps): JSX.Element {
    const [reference, { width, height }] = useSize();
    const [hovered, setHovered] = useState<Maybe<number>>(null);

    const shown = props.points.flatMap((entry, index) => (entry.total !== null ? [{ index, total: entry.total }] : []));
    const hasPrevious = props.points.some((entry) => entry.previousTotal !== null);
    const peak = Math.max(1, ...props.points.map((entry) => Math.max(entry.total ?? 0, entry.previousTotal ?? 0)));
    const step = niceStep(peak);
    const top = step * Math.max(1, Math.ceil((peak * 1.05) / step));
    const plotWidth = Math.max(0, width - PADDING.left - PADDING.right);
    const plotHeight = Math.max(0, height - PADDING.top - PADDING.bottom);
    const bottom = PADDING.top + plotHeight;
    const grid = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
    const lastIndex = Math.max(1, props.points.length - 1);

    /**
     * @function x
     * @description Where a step sits across the plot.
     */
    const x = (index: number): number => PADDING.left + (index / lastIndex) * plotWidth;

    /**
     * @function y
     * @description Where an amount sits up the plot.
     */
    const y = (amount: number): number => bottom - (amount / top) * plotHeight;

    /**
     * @function pick
     * @description Reads the step under the pointer.
     */
    const pick = (event: PointerEvent<HTMLDivElement>): void => {
        const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
        const index = Math.round(((left - PADDING.left) / Math.max(1, plotWidth)) * lastIndex);

        setHovered(Math.min(props.points.length - 1, Math.max(0, index)));
    };

    /**
     * @function leave
     * @description Forgets the hovered step once the mouse leaves the plot. A finger lifting leaves it too, so a touched
     * step stays read until another is touched.
     */
    const leave = (event: PointerEvent<HTMLDivElement>): void => {
        if (event.pointerType !== 'mouse') {
            return;
        }

        setHovered(null);
    };

    const currentPoints = shown.map((entry) => ({ x: x(entry.index), y: y(entry.total) }));
    const previousPoints = hasPrevious ? props.points.map((entry, index) => ({ x: x(index), y: y(entry.previousTotal ?? 0) })) : [];
    const area = currentPoints.length > 1 ? `${linePath(currentPoints)} L${currentPoints.at(-1)?.x ?? 0},${bottom} L${x(0)},${bottom} Z` : '';
    const entry = hovered !== null ? props.points[hovered] ?? null : null;
    const latest = shown.at(-1) ?? null;
    const place = hovered !== null ? tooltipPlace(x(hovered), width) : null;

    return (
        <div className='flex w-full flex-1 flex-col'>
            <div ref={reference} className='relative w-full flex-1 touch-pan-y' style={{ minHeight: MIN_HEIGHT }} onPointerDown={pick} onPointerMove={pick} onPointerLeave={leave}>
                {width > 0 && (
                    <svg width={width} height={height} role='img' aria-label={props.label} className='absolute inset-0'>
                        {grid.map((amount) => (
                            <g key={amount}>
                                <line x1={PADDING.left} x2={width - PADDING.right} y1={y(amount)} y2={y(amount)} stroke={GRID} strokeWidth='1' />
                                <text x={PADDING.left - 8} y={y(amount) + 4} textAnchor='end' fontSize='11' fill={MUTED}>{euro(amount)}</text>
                            </g>
                        ))}
                        {props.ticks.map((index) => (
                            <text key={index} x={x(index)} y={height - 6} textAnchor='middle' fontSize='11' fill={MUTED}>{props.tickOf(index)}</text>
                        ))}
                        {hovered !== null && <line x1={x(hovered)} x2={x(hovered)} y1={PADDING.top} y2={bottom} stroke={GRID} strokeWidth='1.5' />}
                        {previousPoints.length > 0 && <path d={linePath(previousPoints)} fill='none' stroke={PREVIOUS} strokeWidth='2' strokeLinejoin='round' strokeLinecap='round' />}
                        {area !== '' && <path d={area} fill={props.color} fillOpacity='0.08' />}
                        <path d={linePath(currentPoints)} fill='none' stroke={props.color} strokeWidth='2.5' strokeLinejoin='round' strokeLinecap='round' />
                        {latest !== null && hovered === null && <circle cx={x(latest.index)} cy={y(latest.total)} r='4' fill={props.color} stroke='white' strokeWidth='2' />}
                        {hovered !== null && entry !== null && entry.previousTotal !== null && <circle cx={x(hovered)} cy={y(entry.previousTotal)} r='4' fill={PREVIOUS} stroke='white' strokeWidth='2' />}
                        {hovered !== null && entry !== null && entry.total !== null && <circle cx={x(hovered)} cy={y(entry.total)} r='4' fill={props.color} stroke='white' strokeWidth='2' />}
                    </svg>
                )}
                {hovered !== null && entry !== null && place !== null && (
                    <div className={`pointer-events-none absolute z-10 flex flex-col gap-0.5 rounded-xl bg-white px-3 py-1.5 text-[12px] shadow-card ring-1 ring-hairline ${place.isAbove ? 'bottom-full' : 'top-0'}`} style={{ left: place.left, width: TOOLTIP_WIDTH }}>
                        <span className='font-semibold'>{props.titleOf(hovered)}</span>
                        {entry.spent !== null && <TooltipRowComponent label={props.stepLabel} value={euro(entry.spent)} />}
                        {entry.total !== null && <TooltipRowComponent label={props.currentLabel} value={euro(entry.total)} swatch={props.color} />}
                        {entry.previousTotal !== null && <TooltipRowComponent label={props.previousLabel} value={euro(entry.previousTotal)} swatch={PREVIOUS} />}
                        {entry.total !== null && entry.previousTotal !== null && <TooltipRowComponent label={t('stats.difference')} value={signedEuro(entry.total - entry.previousTotal)} valueClass={differenceColor(entry.total - entry.previousTotal)} />}
                    </div>
                )}
            </div>
        </div>
    );
}

export default BudgetCurveComponent;
