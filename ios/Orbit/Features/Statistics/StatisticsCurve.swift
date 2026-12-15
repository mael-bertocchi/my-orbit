import Charts
import SwiftUI

/**
 * @class StatisticsCurve
 * @description What a period spent since its start, step by step (a day in a month, a month otherwise), over the same
 * steps of the period before drawn behind when there is one. Touching or dragging across a step reads what it spent,
 * both periods' totals by then and the difference between them. While the period is under way its line stops at today
 */
struct StatisticsCurve: View {
    let points: [StatisticsFigures.Point] /*!< The steps, the first first */
    let currentLabel: String /*!< The period's name, in the tooltip */
    let previousLabel: String? /*!< The period before's name, in the tooltip, nil without one */
    let color: Color /*!< The period's line colour */

    @State private var selectedIndex: Int? /*!< The step being touched */

    private let previousColor = Theme.neutral400.opacity(0.55) /*!< The period before's line colour, drawn behind */

    /**
     * @class Step
     * @description A step of the curve with its place along the axis
     */
    private struct Step: Identifiable {
        let index: Int /*!< Its place along the axis, from 0 */
        let point: StatisticsFigures.Point /*!< Its figures */

        var id: Int { index } /*!< Its identifier, its place */
    }

    /**
     * @method body
     * @description The chart
     */
    var body: some View {
        Chart {
            if let selected {
                RuleMark(x: .value("Step", selected.index))
                    .foregroundStyle(Theme.divider)
                    .lineStyle(StrokeStyle(lineWidth: 1.5))
                    .annotation(position: .top, overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))) {
                        tooltip(for: selected.point)
                    }
            }
            ForEach(steps) { step in
                if let previousTotal = step.point.previousTotal {
                    LineMark(x: .value("Step", step.index), y: .value("Total", previousTotal), series: .value("Period", "previous"))
                        .foregroundStyle(previousColor)
                        .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
                }
            }
            ForEach(shown) { step in
                AreaMark(x: .value("Step", step.index), y: .value("Total", step.point.total ?? 0))
                    .foregroundStyle(color.opacity(0.12))
                LineMark(x: .value("Step", step.index), y: .value("Total", step.point.total ?? 0), series: .value("Period", "current"))
                    .foregroundStyle(color)
                    .lineStyle(StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
            }
            if let selected {
                if let previousTotal = selected.point.previousTotal {
                    PointMark(x: .value("Step", selected.index), y: .value("Total", previousTotal))
                        .foregroundStyle(Theme.neutral400)
                        .symbolSize(40)
                }
                if let total = selected.point.total {
                    PointMark(x: .value("Step", selected.index), y: .value("Total", total))
                        .foregroundStyle(color)
                        .symbolSize(50)
                }
            } else if let latest = shown.last {
                PointMark(x: .value("Step", latest.index), y: .value("Total", latest.point.total ?? 0))
                    .foregroundStyle(color)
                    .symbolSize(50)
            }
        }
        .chartXScale(domain: 0...max(1, points.count - 1))
        .chartXSelection(value: $selectedIndex)
        .chartXAxis {
            AxisMarks(values: tickIndices) { value in
                AxisValueLabel {
                    if let index = value.as(Int.self), points.indices.contains(index) {
                        Text(verbatim: tick(points[index].key))
                    }
                }
                .font(Theme.font(10))
                .foregroundStyle(Theme.muted)
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) { value in
                AxisGridLine()
                    .foregroundStyle(Theme.divider)
                AxisValueLabel {
                    if let amount = value.as(Double.self) {
                        Text(verbatim: Formatting.euro(amount))
                    }
                }
                .font(Theme.font(10))
                .foregroundStyle(Theme.muted)
            }
        }
        .chartLegend(.hidden)
        .accessibilityLabel(accessibilityText)
    }

    /**
     * @method steps
     * @description Every step, with its place along the axis
     */
    private var steps: [Step] {
        points.enumerated().map { Step(index: $0.offset, point: $0.element) }
    }

    /**
     * @method shown
     * @description The steps already gone, which the period's line goes through
     */
    private var shown: [Step] {
        steps.filter { $0.point.total != nil }
    }

    /**
     * @method selected
     * @description The step being touched
     */
    private var selected: Step? {
        steps.first { $0.index == selectedIndex }
    }

    /**
     * @method isDaily
     * @description Whether each step is a day, rather than a month
     */
    private var isDaily: Bool {
        points.first?.key.count == 10
    }

    /**
     * @method tickIndices
     * @description The steps the axis names: the 1st, 8th, 15th and 22nd and the last day of a month, otherwise about
     * five months spread evenly, the last one kept
     */
    private var tickIndices: [Int] {
        guard !points.isEmpty else {
            return []
        }
        if isDaily {
            return [0, 7, 14, 21, points.count - 1].filter { $0 < points.count }
        }
        let every = max(1, Int((Double(points.count) / 5).rounded(.up)))
        return points.indices.filter { (points.count - 1 - $0) % every == 0 }
    }

    /**
     * @method tick
     * @description A step's name under the axis: the day of the month, or the month's short name, with its year for
     * a span of several years
     *
     * @param key The step's key
     * @returns The name
     */
    private func tick(_ key: String) -> String {
        guard let date = BudgetMath.date(ofKey: key) else {
            return key
        }
        if isDaily {
            return "\(BudgetMath.calendar.component(.day, from: date))"
        }
        if points.count > 12 {
            return Formatting.monthShort(date) + " " + String(key.prefix(4).suffix(2))
        }
        return Formatting.monthShort(date)
    }

    /**
     * @method title
     * @description A step's name in the tooltip: the day, or the month with its year
     *
     * @param key The step's key
     * @returns The name
     */
    private func title(_ key: String) -> String {
        guard let date = BudgetMath.date(ofKey: key) else {
            return key
        }
        return isDaily ? Formatting.dayShort(date) : Formatting.monthWithYear(date)
    }

    /**
     * @method accessibilityText
     * @description The period's total so far, against the period before's by the same step, read aloud
     */
    private var accessibilityText: String {
        guard let latest = shown.last?.point else {
            return currentLabel
        }
        guard let previousLabel, let previousTotal = latest.previousTotal else {
            return [currentLabel, Formatting.euro(latest.total ?? 0)].joined(separator: " ")
        }
        return [currentLabel, Formatting.euro(latest.total ?? 0), previousLabel, Formatting.euro(previousTotal)].joined(separator: " ")
    }

    /**
     * @method tooltip
     * @description The figures of the step being touched: what it spent, both periods' totals by then and the difference
     *
     * @param point The step
     * @returns The tooltip
     */
    private func tooltip(for point: StatisticsFigures.Point) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(verbatim: title(point.key))
                .font(Theme.font(11, .semibold))
                .foregroundStyle(Theme.text)
            if let spent = point.spent {
                tooltipRow(title: isDaily ? String(appLocalized: "That day") : String(appLocalized: "That month"), value: Formatting.euro(spent))
            }
            if let total = point.total {
                tooltipRow(title: currentLabel, value: Formatting.euro(total), swatch: color)
            }
            if let previousLabel, let previousTotal = point.previousTotal {
                tooltipRow(title: previousLabel, value: Formatting.euro(previousTotal), swatch: Theme.neutral400)
                if let total = point.total {
                    tooltipRow(title: String(appLocalized: "Difference"), value: Formatting.signedEuro(total - previousTotal), valueColor: Theme.difference(total - previousTotal))
                }
            }
        }
        .padding(.vertical, 6)
        .padding(.horizontal, 9)
        .glassCard(radius: Theme.controlRadius)
    }

    /**
     * @method tooltipRow
     * @description One figure of the tooltip, with the colour of the line it reads
     *
     * @param title What the figure is
     * @param value The figure
     * @param swatch The colour of the line it reads, if any
     * @param valueColor The figure's colour
     * @returns The row
     */
    private func tooltipRow(title: String, value: String, swatch: Color? = nil, valueColor: Color = Theme.text) -> some View {
        HStack(spacing: 5) {
            if let swatch {
                Circle().fill(swatch).frame(width: 6, height: 6)
            }
            Text(verbatim: title)
                .font(Theme.font(11))
                .foregroundStyle(Theme.muted)
                .lineLimit(1)
            Spacer(minLength: 8)
            Text(verbatim: value)
                .font(Theme.font(11, .semibold))
                .foregroundStyle(valueColor)
                .monospacedDigit()
        }
        .frame(width: 170)
    }
}
