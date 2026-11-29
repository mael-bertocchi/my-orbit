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
 * @function useWidth
 * @description The width an element takes, followed as it resizes.
 *
 * @returns {[RefObject<HTMLDivElement | null>, number]} The element's reference and its width.
 */
export function useWidth(): [RefObject<HTMLDivElement | null>, number] {
    const reference = useRef<HTMLDivElement | null>(null);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const element = reference.current;

        if (element === null) {
            return;
        }

        const observer = new ResizeObserver(() => setWidth(element.clientWidth));

        observer.observe(element);
        setWidth(element.clientWidth);

        return () => observer.disconnect();
    }, []);

    return [reference, width];
}
