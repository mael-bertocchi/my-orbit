import SwiftUI

/**
 * @class SunPressStyle
 * @description How the sun answers a finger: it sinks a little while pressed and springs back when let go
 */
private struct SunPressStyle: ButtonStyle {
    /**
     * @method makeBody
     * @description The sun, pressed or not
     *
     * @param configuration The button's label and whether it is pressed
     * @returns The sun
     */
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.93 : 1)
            .animation(.spring(response: 0.3, dampingFraction: 0.55), value: configuration.isPressed)
    }
}

/**
 * @class OrbitPlanet
 * @description A small sphere travelling on one of the orbits
 */
private struct OrbitPlanet {
    let radius: CGFloat /*!< The radius of its orbit, in points */
    let secondsPerTurn: Double /*!< How long one turn takes */
    let angle: Double /*!< Where it starts on its orbit, in degrees clockwise from the right */
    let size: CGFloat /*!< Its diameter, in points */
    let colors: [Color] /*!< Its light, from its lit spot to its night side */

    /**
     * @method degrees
     * @description Where it stands on its orbit at a moment
     *
     * @param time The moment, in seconds
     * @returns Its angle, in degrees clockwise from the right
     */
    func degrees(at time: TimeInterval) -> Double {
        angle + time.truncatingRemainder(dividingBy: secondsPerTurn) / secondsPerTurn * 360
    }
}

/**
 * @class Projection
 * @description Where a point of the orbital plane falls on the screen, seen in perspective
 */
private struct Projection {
    let offset: CGSize /*!< Its offset from the centre of the picture */
    let scale: CGFloat /*!< How much nearer points grow and farther ones shrink */
    let isNear: Bool /*!< Whether it is on the half of the plane in front of the sun */
}

/**
 * @class OrbitHero
 * @description The sign-in screen's picture: a small solar system seen in perspective, a warm sun in its golden halo
 * with three planets turning on two inclined orbits, passing behind the sun and growing as they come near. The sun is the
 * screen's one button when given an action: at rest its halo breathes and two golden waves spread from it across the
 * orbital plane as an invitation; while what it started is under way the halo swells and breathes
 * faster, the sun glows and a golden arc turns around it; each new failure shakes it once. Everything stands still when the
 * device asks for less motion
 */
struct OrbitHero: View {
    let label: LocalizedStringKey /*!< What touching the sun does, for VoiceOver */
    let isWorking: Bool /*!< Whether what the sun started is under way */
    let failures: Int /*!< How many times it failed, each new failure shaking the sun once */
    let action: (() -> Void)? /*!< What touching the sun starts, or nil when it can't be touched */

    @Environment(\.accessibilityReduceMotion) private var reduceMotion /*!< Whether the device asks for less motion */

    /**
     * @constant side
     * @description The side of the square the picture draws in, wide enough for the outer orbit
     */
    private static let side: CGFloat = 300

    /**
     * @constant sunSize
     * @description The diameter of the sun at the centre
     */
    private static let sunSize: CGFloat = 56

    /**
     * @constant haloSize
     * @description The diameter of the golden halo the sun casts around it
     */
    private static let haloSize: CGFloat = 140

    /**
     * @constant arcSize
     * @description The diameter of the golden arc that turns around the sun while what it started is under way
     */
    private static let arcSize: CGFloat = sunSize + 20

    /**
     * @constant rippleSeconds
     * @description How long one golden wave takes to spread from the sun and fade, the second one starting half way
     */
    private static let rippleSeconds: Double = 3.6

    /**
     * @constant inclination
     * @description How far the orbital plane leans away from the viewer, in radians
     */
    private static let inclination: Double = 76 * .pi / 180

    /**
     * @constant roll
     * @description How far the orbital plane is turned on the screen, in radians, so the orbits climb gently to the right
     */
    private static let roll: Double = -12 * .pi / 180

    /**
     * @constant viewerDistance
     * @description How far the viewer stands from the sun, in points, which sets how strong the perspective is
     */
    private static let viewerDistance: Double = 700

    /**
     * @constant planets
     * @description The three planets: a slate one close in, a golden one and a small pale one further out
     */
    private static let planets: [OrbitPlanet] = [
        OrbitPlanet(radius: 92, secondsPerTurn: 28, angle: 30, size: 12, colors: [Color(hex: 0xC3CBD6), Color(hex: 0x7E8A9A), Color(hex: 0x434C59)]),
        OrbitPlanet(radius: 136, secondsPerTurn: 48, angle: 150, size: 15, colors: [Color(hex: 0xFFF9EC), Color(hex: 0xE8D2A6), Color(hex: 0xB3925E)]),
        OrbitPlanet(radius: 136, secondsPerTurn: 48, angle: 300, size: 7, colors: [.white, Color(hex: 0xD5DCE5), Color(hex: 0x98A3B2)])
    ]

    /**
     * @constant sunShading
     * @description The sun's light, lit from the top left: a white spot, a warm white body and a golden rim, which make it
     * read as a sphere
     */
    private static let sunShading = RadialGradient(stops: [
        .init(color: .white, location: 0),
        .init(color: Color(hex: 0xFFF8EA), location: 0.18),
        .init(color: Color(hex: 0xF4E6C8), location: 0.55),
        .init(color: Color(hex: 0xDCC39A), location: 0.85),
        .init(color: Color(hex: 0xC9AC7C), location: 1)
    ], center: UnitPoint(x: 0.36, y: 0.3), startRadius: 0, endRadius: sunSize * 0.8)

    /**
     * @constant sunNightSide
     * @description The shade on the sun's side away from its light, which gives it its volume
     */
    private static let sunNightSide = RadialGradient(colors: [.clear, Color(hex: 0xB08C54).opacity(0.35)], center: UnitPoint(x: 0.3, y: 0.25), startRadius: sunSize * 0.4, endRadius: sunSize * 0.85)

    /**
     * @constant haloGlow
     * @description The halo's glow, golden near the sun and fading out before its edge
     */
    private static let haloGlow = RadialGradient(stops: [
        .init(color: Color(hex: 0xF3E6CC).opacity(0.9), location: 0),
        .init(color: Color(hex: 0xE8D6B4).opacity(0.45), location: 0.35),
        .init(color: .clear, location: 0.7)
    ], center: .center, startRadius: 0, endRadius: haloSize / 2)

    /**
     * @constant orbitRadii
     * @description The radii of the two orbits drawn around the sun
     */
    private static let orbitRadii: [CGFloat] = [92, 136]

    /**
     * @method body
     * @description The picture
     */
    var body: some View {
        TimelineView(.animation(paused: reduceMotion)) { context in
            let time = reduceMotion ? 0 : context.date.timeIntervalSinceReferenceDate

            ZStack {
                Circle()
                    .fill(RadialGradient(colors: [Theme.accent.opacity(0.22), .clear], center: .center, startRadius: 0, endRadius: Self.side * 0.32))

                ForEach(Self.orbitRadii, id: \.self) { radius in
                    Self.circle(radius: radius)
                        .stroke(Color.white.opacity(0.14), lineWidth: 1)
                }

                if action != nil && !isWorking && !reduceMotion {
                    ForEach(0..<2, id: \.self) { index in
                        ripple(at: time + Double(index) * Self.rippleSeconds / 2)
                    }
                }

                planets(at: time, isNear: false)
            }
            .frame(width: Self.side, height: Self.side)
            .accessibilityHidden(true)
            .overlay {
                if let action {
                    Button(action: action) {
                        sun(at: time)
                    }
                    .buttonStyle(SunPressStyle())
                    .disabled(isWorking)
                    .accessibilityLabel(Text(label))
                } else {
                    sun(at: time)
                        .accessibilityHidden(true)
                }
            }
            .overlay {
                planets(at: time, isNear: true)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        }
    }

    /**
     * @method project
     * @description Where a point of the orbital plane falls on the screen: the plane leans away by its inclination, the
     * viewer's perspective grows what comes near, then the whole turns by the roll
     *
     * @param radius How far the point is from the sun, in points
     * @param degrees Its angle in the plane, in degrees clockwise from the right
     * @returns Where it falls
     */
    private static func project(radius: CGFloat, degrees: Double) -> Projection {
        let radians = degrees * .pi / 180
        let across = Double(radius) * cos(radians)
        let along = Double(radius) * sin(radians)
        let depth = along * sin(inclination)
        let scale = viewerDistance / (viewerDistance - depth)
        let x = across * scale
        let y = along * cos(inclination) * scale

        return Projection(offset: CGSize(width: x * cos(roll) - y * sin(roll), height: x * sin(roll) + y * cos(roll)), scale: scale, isNear: depth > 0)
    }

    /**
     * @method circle
     * @description A circle of the orbital plane around the sun, as it falls on the screen
     *
     * @param radius Its radius, in points
     * @returns Its outline, in the picture's square
     */
    private static func circle(radius: CGFloat) -> Path {
        Path { path in
            for step in 0...96 {
                let offset = project(radius: radius, degrees: Double(step) * 360 / 96).offset
                let point = CGPoint(x: side / 2 + offset.width, y: side / 2 + offset.height)

                if step != 0 {
                    path.addLine(to: point)
                } else {
                    path.move(to: point)
                }
            }
            path.closeSubpath()
        }
    }

    /**
     * @method planets
     * @description The planets on one half of the plane at a moment: the far half is drawn behind the sun and the near
     * half in front of it, which lets them pass behind it
     *
     * @param time The moment, in seconds
     * @param isNear Whether to draw the near half
     * @returns The planets
     */
    private func planets(at time: TimeInterval, isNear: Bool) -> some View {
        ZStack {
            ForEach(Self.planets.indices, id: \.self) { index in
                let planet = Self.planets[index]
                let projection = Self.project(radius: planet.radius, degrees: planet.degrees(at: time))

                if projection.isNear == isNear {
                    Circle()
                        .fill(RadialGradient(colors: planet.colors, center: UnitPoint(x: 0.35, y: 0.3), startRadius: 0, endRadius: planet.size * 0.75))
                        .frame(width: planet.size, height: planet.size)
                        .scaleEffect(projection.scale)
                        .offset(projection.offset)
                }
            }
        }
        .frame(width: Self.side, height: Self.side)
    }

    /**
     * @method sun
     * @description The sun in its halo at a moment, with its turning arc while busy, shaken once by each new failure
     *
     * @param time The moment, in seconds
     * @returns The sun
     */
    private func sun(at time: TimeInterval) -> some View {
        let breathPeriod = isWorking ? 1.4 : 4
        let breath = (1 - cos(time / breathPeriod * 2 * .pi)) / 2

        return ZStack {
            Circle()
                .fill(Self.haloGlow)
                .frame(width: Self.haloSize, height: Self.haloSize)
                .scaleEffect(1 + breath * 0.08)
                .opacity(0.85 + breath * 0.15)
                .scaleEffect(isWorking ? 1.25 : 1)

            Circle()
                .trim(from: 0, to: 0.28)
                .stroke(Color(hex: 0xE2CFAC), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                .frame(width: Self.arcSize, height: Self.arcSize)
                .rotationEffect(.degrees(time.truncatingRemainder(dividingBy: 1.2) / 1.2 * 360))
                .opacity(isWorking ? 1 : 0)

            Circle()
                .fill(Self.sunShading)
                .overlay(Circle().fill(Self.sunNightSide))
                .frame(width: Self.sunSize, height: Self.sunSize)
                .shadow(color: Color.black.opacity(0.35), radius: 12, y: 10)
                .shadow(color: Color(hex: 0xE2CFAC).opacity(isWorking ? 0.9 : 0), radius: 18)
                .scaleEffect(isWorking ? 1.1 : 1)
        }
        .frame(width: Self.haloSize, height: Self.haloSize)
        .contentShape(Circle())
        .animation(reduceMotion ? nil : .easeOut(duration: 0.5), value: isWorking)
        .keyframeAnimator(initialValue: CGFloat.zero, trigger: failures) { content, offset in
            content.offset(x: reduceMotion ? 0 : offset)
        } keyframes: { _ in
            KeyframeTrack {
                LinearKeyframe(-8, duration: 0.08)
                LinearKeyframe(8, duration: 0.08)
                LinearKeyframe(-8, duration: 0.08)
                LinearKeyframe(8, duration: 0.08)
                LinearKeyframe(0, duration: 0.08)
            }
        }
    }

    /**
     * @method ripple
     * @description One golden wave spreading across the orbital plane from the sun at a moment, growing as it fades
     *
     * @param time The moment, in seconds, shifted for the second wave
     * @returns The wave
     */
    private func ripple(at time: TimeInterval) -> some View {
        let progress = time.truncatingRemainder(dividingBy: Self.rippleSeconds) / Self.rippleSeconds
        let eased = 1 - pow(1 - progress, 2)

        return Self.circle(radius: Self.sunSize / 2 * (1 + eased * 2.2))
            .stroke(Color(hex: 0xE2CFAC), lineWidth: 1.5)
            .opacity(0.6 * (1 - progress))
    }
}
