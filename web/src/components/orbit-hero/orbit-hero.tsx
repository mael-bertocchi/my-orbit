import type { Maybe } from 'models';
import { useState, type CSSProperties, type JSX, type PointerEvent } from 'react';

/**
 * @interface OrbitHeroComponentProps
 * @description Orbit hero properties
 */
interface OrbitHeroComponentProps {
    label: string; /*!< What touching the sun does, for assistive technologies */
    isWorking: boolean; /*!< Whether what the sun started is under way */
    failures: number; /*!< How many times it failed, each new failure shaking the sun once */
    onActivate: Maybe<() => void>; /*!< What touching the sun starts, or null when it can't be touched */
}

/**
 * @interface SunComponentProps
 * @description Sun properties
 */
interface SunComponentProps {
    isInteractive: boolean; /*!< Whether it answers the pointer */
    isWorking: boolean; /*!< Whether what it started is under way */
    failures: number; /*!< How many times what it started failed, each new failure shaking it once */
}

/**
 * @interface Planet
 * @description A small sphere travelling on one of the orbits.
 */
interface Planet {
    radius: number; /*!< The radius of its orbit, in pixels */
    seconds: number; /*!< How long one turn takes */
    angle: number; /*!< Where it starts on its orbit, in degrees clockwise from the right */
    size: number; /*!< Its diameter, in pixels */
    shading: string; /*!< Its light, brightest toward the sun */
}

/**
 * @interface Tilt
 * @description How far the pointer leans the system, in degrees.
 */
interface Tilt {
    x: number; /*!< Around the horizontal axis, opening the orbits when the pointer goes down */
    y: number; /*!< Around the vertical axis, turning them toward the pointer */
}

/**
 * @type HalfName
 * @description Which half of the orbital plane a layer draws: the far one behind the sun, or the near one in front of it.
 */
type HalfName = 'far' | 'near';

/**
 * @interface SystemComponentProps
 * @description System properties
 */
interface SystemComponentProps {
    half: HalfName; /*!< The half it draws */
    isInviting: boolean; /*!< Whether the golden waves that invite a touch spread across the plane */
}

/**
 * @constant HERO_SIZE
 * @description The side of the square the hero draws in, in pixels, wide enough for the outer orbit
 */
const HERO_SIZE = 380;

/**
 * @constant SUN_SIZE
 * @description The diameter of the sun at the centre, in pixels
 */
const SUN_SIZE = 68;

/**
 * @constant SUN_SHADING
 * @description The sun's light, lit from the top left: a white spot, a warm white body and a golden rim, which make it
 * read as a sphere
 */
const SUN_SHADING = 'radial-gradient(circle at 36% 30%, #FFFFFF, #FFF8EA 18%, #F4E6C8 55%, #DCC39A 85%, #C9AC7C)';

/**
 * @constant SUN_DEPTH
 * @description The shadows that give the sun its volume: its night side inside it and the soft shadow it casts below
 */
const SUN_DEPTH = 'inset -7px -9px 16px rgb(176 140 84 / 0.35), 0 14px 26px rgb(67 76 89 / 0.24)';

/**
 * @constant SUN_GLOW
 * @description The sun's volume with a golden glow around it, while what it started is under way
 */
const SUN_GLOW = `0 0 38px rgb(226 207 172 / 0.95), ${SUN_DEPTH}`;

/**
 * @constant HALO_SIZE
 * @description The diameter of the golden halo the sun casts around it, in pixels
 */
const HALO_SIZE = 170;

/**
 * @constant HALO_GLOW
 * @description The halo's glow, golden near the sun and fading out before its edge
 */
const HALO_GLOW = 'radial-gradient(circle, rgb(243 230 204 / 0.9), rgb(232 214 180 / 0.45) 35%, transparent 70%)';

/**
 * @constant RIPPLE_DELAYS
 * @description When each of the two golden waves that invite a touch starts spreading from the sun, half a cycle apart
 */
const RIPPLE_DELAYS: readonly string[] = ['0s', '1.8s'];

/**
 * @constant ARC_SIZE
 * @description The diameter of the golden arc that turns around the sun while what it started is under way, in pixels
 */
const ARC_SIZE = SUN_SIZE + 22;

/**
 * @constant CENTERED
 * @description The classes that set an element's corner at the centre of its parent, its margins from centred() then
 * bringing its own centre there, which leaves its transform free for the animations
 */
const CENTERED = 'absolute left-1/2 top-1/2';

/**
 * @constant ORBIT_RADII
 * @description The radii of the two orbits drawn around the sun, in pixels
 */
const ORBIT_RADII: readonly number[] = [116, 172];

/**
 * @constant INCLINATION
 * @description How far the orbital plane leans away from the viewer, in degrees
 */
const INCLINATION = 76;

/**
 * @constant ROLL
 * @description How far the orbital plane is turned on the screen, in degrees, so the orbits climb gently to the right
 */
const ROLL = -12;

/**
 * @constant PLANET_LIFT
 * @description How far a planet stands toward the viewer once upright, in pixels, so its orbit's line passes behind it
 * instead of across it
 */
const PLANET_LIFT = 12;

/**
 * @constant UPRIGHT
 * @description The turn that stands a planet back up out of the orbital plane, undoing the plane's inclination and the
 * pointer's lean in reverse order, so it faces the viewer, then lifting it in front of its orbit
 */
const UPRIGHT = `rotateY(calc(-1 * var(--tilt-y))) rotateX(calc(-${INCLINATION}deg - var(--tilt-x))) translateZ(${PLANET_LIFT}px)`;

/**
 * @constant MAX_TILT
 * @description How far the pointer can lean the system at most, in degrees
 */
const MAX_TILT: Tilt = { x: 7, y: 10 };

/**
 * @constant LEVEL
 * @description The system's lean when the pointer is away
 */
const LEVEL: Tilt = { x: 0, y: 0 };

/**
 * @constant PLANETS
 * @description The three planets: a slate one close in, a golden one and a small pale one further out
 */
const PLANETS: readonly Planet[] = [
    { radius: 116, seconds: 28, angle: 30, size: 15, shading: 'radial-gradient(circle at 35% 30%, #C3CBD6, #7E8A9A 45%, #434C59)' },
    { radius: 172, seconds: 48, angle: 150, size: 19, shading: 'radial-gradient(circle at 35% 30%, #FFF9EC, #E8D2A6 50%, #B3925E)' },
    { radius: 172, seconds: 48, angle: 300, size: 9, shading: 'radial-gradient(circle at 35% 30%, #FFFFFF, #D5DCE5 55%, #98A3B2)' }
];

/**
 * @constant HALF_CLIPS
 * @description What each layer keeps of the system: the upper half of the hero holds the far side of the orbits, the
 * lower half their near side
 */
const HALF_CLIPS: Record<HalfName, string> = {
    far: 'inset(0 0 50% 0)',
    near: 'inset(50% 0 0 0)'
};

/**
 * @function centred
 * @description The size and margins that centre a round element on the point its corner is set at
 *
 * @param {number} size The element's diameter, in pixels
 * @returns {CSSProperties} Its size and margins
 */
function centred(size: number): CSSProperties {
    return { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 };
}

/**
 * @function PlanetComponent
 * @description A planet on its orbit: the orbit turns it around the sun while it turns back as fast and stands up again,
 * so it always faces the viewer as a sphere, larger as it comes near and passing behind the sun on the far side
 *
 * @param {Planet} props The planet
 * @returns {JSX.Element} The planet
 */
function PlanetComponent(props: Planet): JSX.Element {
    const turn: CSSProperties = { animationDuration: `${props.seconds}s` };
    const placement: CSSProperties = { ...centred(props.size), transform: `rotate(${props.angle}deg) translateX(${props.radius}px) rotate(${-props.angle}deg)` };

    return (
        <span className='absolute inset-0 animate-orbit [transform-style:preserve-3d] motion-reduce:animate-none' style={turn}>
            <span className={`${CENTERED} [transform-style:preserve-3d]`} style={placement}>
                <span className='block h-full w-full animate-orbit [animation-direction:reverse] [transform-style:preserve-3d] motion-reduce:animate-none' style={turn}>
                    <span className='block h-full w-full rounded-full [mask-image:radial-gradient(circle_closest-side,#000_86%,transparent)] transition-transform duration-700 ease-out will-change-transform motion-reduce:transition-none' style={{ backgroundImage: props.shading, transform: UPRIGHT }} />
                </span>
            </span>
        </span>
    );
}

/**
 * @function SystemComponent
 * @description One half of the orbital plane, seen in perspective: the orbits, the planets and, as an invitation, two
 * golden waves spreading across the plane from the sun. The far half is drawn behind the sun and the near half in front
 * of it, which lets the planets pass behind it
 *
 * @param {SystemComponentProps} props The properties of the component
 * @returns {JSX.Element} The half
 */
function SystemComponent(props: SystemComponentProps): JSX.Element {
    const plane: CSSProperties = { transform: `rotate(${ROLL}deg) rotateX(calc(${INCLINATION}deg + var(--tilt-x))) rotateY(var(--tilt-y))` };

    return (
        <div className='pointer-events-none absolute inset-0 [perspective:900px]' style={{ clipPath: HALF_CLIPS[props.half] }} aria-hidden='true'>
            <div className='absolute inset-0 transition-transform duration-700 ease-out [transform-style:preserve-3d] motion-reduce:transition-none' style={plane}>
                {ORBIT_RADII.map((radius: number) => <span key={radius} className={`${CENTERED} rounded-full border border-[rgb(86_97_111/0.22)]`} style={centred(radius * 2)} />)}
                {props.isInviting && RIPPLE_DELAYS.map((delay: string) => <span key={delay} className={`${CENTERED} rounded-full border-2 border-[#E2CFAC] opacity-0 animate-ripple motion-reduce:hidden`} style={{ ...centred(SUN_SIZE), animationDelay: delay }} />)}
                {PLANETS.map((planet: Planet) => <PlanetComponent key={planet.angle} {...planet} />)}
            </div>
        </div>
    );
}

/**
 * @function SunComponent
 * @description The sun in its golden halo. At rest the halo breathes slowly; hovering brightens the halo and lifts the
 * sun, pressing sinks it. While what it started is under way, the halo swells and breathes faster, the sun glows and a
 * golden arc turns around it. For those who ask for less motion, nothing breathes or turns.
 *
 * @param {SunComponentProps} props The properties of the component
 * @returns {JSX.Element} The sun
 */
function SunComponent(props: SunComponentProps): JSX.Element {
    const isInviting = props.isInteractive && !props.isWorking;
    const haloScale = props.isWorking ? 'scale-125' : isInviting ? 'group-hover:scale-110' : '';
    const sunScale = props.isWorking ? 'scale-110' : isInviting ? 'group-hover:scale-[1.07] group-active:scale-95' : '';

    return (
        <span key={props.failures} className={`absolute inset-0 ${props.failures > 0 ? 'animate-shake motion-reduce:animate-none' : ''}`}>
            <span className={`${CENTERED} transition-transform duration-500 ease-out motion-reduce:transition-none ${haloScale}`} style={centred(HALO_SIZE)}>
                <span className={`block h-full w-full rounded-full animate-breathe motion-reduce:animate-none ${props.isWorking ? '[animation-duration:1.4s]' : ''}`} style={{ backgroundImage: HALO_GLOW }} />
            </span>
            <span className={`${CENTERED} transition-opacity duration-500 ${props.isWorking ? 'opacity-100' : 'opacity-0'}`} style={centred(ARC_SIZE)}>
                <span className='block h-full w-full animate-spin rounded-full border-[2.5px] border-transparent border-t-[#CDAE73] [animation-duration:1.2s] motion-reduce:animate-none' />
            </span>
            <span className={`${CENTERED} rounded-full transition-[transform,box-shadow] duration-300 ease-out motion-reduce:transition-none group-focus-visible:ring-2 group-focus-visible:ring-accent group-focus-visible:ring-offset-4 group-focus-visible:ring-offset-canvas ${sunScale}`} style={{ ...centred(SUN_SIZE), backgroundImage: SUN_SHADING, boxShadow: props.isWorking ? SUN_GLOW : SUN_DEPTH }} />
        </span>
    );
}

/**
 * @function tiltToward
 * @description How far the system leans toward a mouse over the hero, more the further the mouse is from its centre;
 * a touch, or a device asking for less motion, leaves it level
 *
 * @param {PointerEvent<HTMLDivElement>} event The pointer's move
 * @returns {Tilt} The lean
 */
function tiltToward(event: PointerEvent<HTMLDivElement>): Tilt {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return LEVEL;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const across = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    const down = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));

    return { x: -down * MAX_TILT.x, y: across * MAX_TILT.y };
}

/**
 * @function OrbitHeroComponent
 * @description The sign-in page's picture: a small solar system seen in perspective, a warm sun in its golden halo with
 * three planets turning on two inclined orbits, passing behind the sun and growing as they come near. The system leans
 * gently toward the mouse. The sun is the page's one button when it can be touched, and it shakes once each time what it
 * started fails. Everything stands still for those who ask for less motion.
 *
 * @param {OrbitHeroComponentProps} props The properties of the component
 * @returns {JSX.Element} The picture
 */
function OrbitHeroComponent(props: OrbitHeroComponentProps): JSX.Element {
    const [tilt, setTilt] = useState<Tilt>(LEVEL);
    const isInviting = props.onActivate !== null && !props.isWorking;
    const sun: JSX.Element = <SunComponent isInteractive={props.onActivate !== null} isWorking={props.isWorking} failures={props.failures} />;
    const lean: Record<'--tilt-x' | '--tilt-y', string> = { '--tilt-x': `${tilt.x}deg`, '--tilt-y': `${tilt.y}deg` };
    const frame: CSSProperties = { width: HERO_SIZE, height: HERO_SIZE, ...lean };

    return (
        <div className='relative mx-auto' style={frame} onPointerMove={(event) => setTilt(tiltToward(event))} onPointerLeave={() => setTilt(LEVEL)}>
            <div className='absolute inset-[18%] rounded-full bg-[radial-gradient(circle,rgb(86_97_111/0.14),transparent_70%)]' aria-hidden='true' />
            <SystemComponent half='far' isInviting={isInviting} />
            <div className={CENTERED} style={centred(HALO_SIZE)}>
                {props.onActivate !== null ? (
                    <button type='button' aria-label={props.label} aria-busy={props.isWorking} disabled={props.isWorking} onClick={props.onActivate} className='group relative block h-full w-full cursor-pointer rounded-full outline-none disabled:cursor-progress'>
                        {sun}
                    </button>
                ) : (
                    <div className='relative h-full w-full' aria-hidden='true'>{sun}</div>
                )}
            </div>
            <SystemComponent half='near' isInviting={isInviting} />
        </div>
    );
}

export default OrbitHeroComponent;
