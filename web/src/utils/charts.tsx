import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * @constant GRID_STEPS
 * @description How many lines the amounts are read against.
 */
const GRID_STEPS = 4;

/**
 * @function niceStep
 * @description A round step for the amounts' grid: 1, 2 or 5 times a power of ten.
 *
 * @param {number} maximum The highest amount to show.
 *
 * @returns {number} The step between two lines.
 */
export function niceStep(maximum: number): number {
    const raw = Math.max(1, maximum) / GRID_STEPS;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const multiple = [1, 2, 5, 10].find((candidate) => candidate * magnitude >= raw) ?? 10;

    return multiple * magnitude;
}

/**
 * @interface ElementSize
 * @description The size an element takes, in pixels.
 */
export interface ElementSize {
    width: number; /*!< Its width */
    height: number; /*!< Its height */
}

/**
 * @function useSize
 * @description The size an element takes, followed as it resizes.
 *
 * @returns {[RefObject<HTMLDivElement | null>, ElementSize]} The element's reference and its size.
 */
export function useSize(): [RefObject<HTMLDivElement | null>, ElementSize] {
    const reference = useRef<HTMLDivElement | null>(null);
    const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

    useEffect(() => {
        const element = reference.current;

        if (element === null) {
            return;
        }

        /**
         * @function measure
         * @description Reads the element's size.
         */
        const measure = (): void => setSize({ width: element.clientWidth, height: element.clientHeight });
        const observer = new ResizeObserver(measure);

        observer.observe(element);
        measure();

        return () => observer.disconnect();
    }, []);

    return [reference, size];
}
