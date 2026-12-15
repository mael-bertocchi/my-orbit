import type { JSX, ReactNode } from 'react';

/**
 * @constant STROKE_RATIO
 * @description How thick the ring is, as a share of its diameter.
 */
const STROKE_RATIO = 0.13;

/**
 * @constant GAP
 * @description The room left between two slices, in pixels along the ring.
 */
const GAP = 2.5;

/**
 * @interface DonutSlice
 * @description One slice of the ring
 */
export interface DonutSlice {
    key: string; /*!< What tells it apart */
    value: number; /*!< Its size, against the others */
    color: string; /*!< Its colour */
}

/**
 * @interface DonutComponentProps
 * @description What the ring shows
 */
interface DonutComponentProps {
    slices: DonutSlice[]; /*!< The slices, clockwise from the top */
    size: number; /*!< Its diameter, in pixels */
    label: string; /*!< What it says, for those who can't see it */
    children?: ReactNode; /*!< What sits in its middle */
}

/**
 * @function DonutComponent
 * @description A ring cut in slices, each as long as its share of the whole, with a thin gap between two slices; an
 * empty grey ring when there is nothing to share.
 *
 * @param {DonutComponentProps} props The properties of the component
 */
function DonutComponent(props: DonutComponentProps): JSX.Element {
    const stroke = Math.round(props.size * STROKE_RATIO);
    const radius = (props.size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const total = props.slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);
    const gap = props.slices.length > 1 ? GAP : 0;
    const starts = props.slices.reduce<number[]>((offsets, slice) => [...offsets, (offsets.at(-1) ?? 0) + (Math.max(0, slice.value) / Math.max(total, 1)) * circumference], [0]);

    return (
        <div className='relative shrink-0' style={{ width: props.size, height: props.size }}>
            <svg width={props.size} height={props.size} className='-rotate-90' role='img' aria-label={props.label}>
                <circle cx={props.size / 2} cy={props.size / 2} r={radius} fill='none' stroke='#EDEDF0' strokeWidth={stroke} opacity={total !== 0 ? 0 : 1} />
                {total > 0 && props.slices.map((slice, index) => (
                    <circle key={slice.key} cx={props.size / 2} cy={props.size / 2} r={radius} fill='none' stroke={slice.color} strokeWidth={stroke} strokeDasharray={`${Math.max(0.5, (starts[index + 1] ?? 0) - (starts[index] ?? 0) - gap)} ${circumference}`} strokeDashoffset={-(starts[index] ?? 0)} />
                ))}
            </svg>
            <div className='absolute inset-0 flex flex-col items-center justify-center text-center'>
                {props.children}
            </div>
        </div>
    );
}

export default DonutComponent;
