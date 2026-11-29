import Charts
import SwiftUI

/**
 * @class BudgetCurve
 * @description What the month spent since the 1st, day by day, over the same days of the month before drawn behind, and
 * the budget as a dashed line. Touching or dragging across a day reads what it spent, both months' totals by then and
 * the difference between them. In the current month the line stops at today, the month before going on to its end
 */
struct BudgetCurve: View {
    let month: Date /*!< Any day of the month */
    let days: [MonthFigures.Day] /*!< Each day of the month, the 1st first */
    let limit: Double /*!< The month's budget, drawn as a dashed line when above 0 */
    let color: Color /*!< The month's line colour */

    @State private var selectedDay: Int? /*!< The day being touched */

    private let previousColor = Theme.neutral400.opacity(0.55) /*!< The month before's line colour, drawn behind */

    /**
     * @method body
     * @description The chart
     */
    var body: some View {
        Chart {
            if limit > 0 {
                RuleMark(y: .value("Budget", limit))
                    .foregroundStyle(Theme.neutral400)
                    .lineStyle(StrokeStyle(lineWidth: 1.5, dash: [4, 4]))
            }
            if let selected {
                RuleMark(x: .value("Day", selected.day))
                    .foregroundStyle(Theme.divider)
                    .lineStyle(StrokeStyle(lineWidth: 1.5))
                    .annotation(position: .top, overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))) {
                        tooltip(for: selected)
                    }
            }
            ForEach(days) { day in
                LineMark(x: .value("Day", day.day), y: .value("Total", day.previousTotal), series: .value("Month", "previous"))
                    .foregroundStyle(previousColor)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
            }
            ForEach(shown) { day in
                AreaMark(x: .value("Day", day.day), y: .value("Total", day.total ?? 0))
                    .foregroundStyle(color.opacity(0.12))
                LineMark(x: .value("Day", day.day), y: .value("Total", day.total ?? 0), series: .value("Month", "current"))
                    .foregroundStyle(color)
                    .lineStyle(StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
            }
            if let selected {
                PointMark(x: .value("Day", selected.day), y: .value("Total", selected.previousTotal))
                    .foregroundStyle(Theme.neutral400)
                    .symbolSize(40)
                if let total = selected.total {
                    PointMark(x: .value("Day", selected.day), y: .value("Total", total))
                        .foregroundStyle(color)
                        .symbolSize(50)
                }
            } else if let latest = shown.last {
                PointMark(x: .value("Day", latest.day), y: .value("Total", latest.total ?? 0))
                    .foregroundStyle(color)
                    .symbolSize(50)
            }
        }
        .chartXScale(domain: 1...max(2, days.count))
        .chartXSelection(value: $selectedDay)
        .chartXAxis {
            AxisMarks(values: [1, 8, 15, 22, days.count]) { value in
                AxisValueLabel {
                    if let day = value.as(Int.self) {
                        Text(verbatim: "\(day)")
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
     * @method previousMonth
     * @description The month before, whose line is drawn behind
     */
    private var previousMonth: Date {
        BudgetMath.shiftMonth(month, by: -1)
    }

    /**
     * @method shown
     * @description The days already gone, which the month's line goes through
     */
    private var shown: [MonthFigures.Day] {
        days.filter { $0.total != nil }
    }

    /**
     * @method selected
     * @description The day being touched
     */
    private var selected: MonthFigures.Day? {
        days.first { $0.day == selectedDay }
    }

    /**
     * @method accessibilityText
     * @description The month's total so far against the month before's by the same day, read aloud
     */
    private var accessibilityText: String {
        guard let latest = shown.last else {
            return Formatting.monthTitle(month)
        }
        return [Formatting.monthTitle(month), Formatting.euro(latest.total ?? 0), Formatting.monthTitle(previousMonth), Formatting.euro(latest.previousTotal)].joined(separator: " ")
    }

    /**
     * @method tooltip
     * @description The figures of the day being touched: what it spent, both months' totals by then and the difference
     *
     * @param day The day
     * @returns The tooltip
     */
    private func tooltip(for day: MonthFigures.Day) -> some View {
        let date = BudgetMath.calendar.date(byAdding: .day, value: day.day - 1, to: BudgetMath.monthStart(month)) ?? month
        return VStack(alignment: .leading, spacing: 3) {
            Text(verbatim: Formatting.dayShort(date))
                .font(Theme.font(11, .semibold))
                .foregroundStyle(Theme.text)
            if let spent = day.spent {
                tooltipRow(title: String(appLocalized: "That day"), value: Formatting.euro(spent))
            }
            if let total = day.total {
                tooltipRow(title: Formatting.monthTitle(month), value: Formatting.euro(total), swatch: color)
            }
            tooltipRow(title: Formatting.monthTitle(previousMonth), value: Formatting.euro(day.previousTotal), swatch: Theme.neutral400)
            if let total = day.total {
                tooltipRow(title: String(appLocalized: "Difference"), value: signedEuro(total - day.previousTotal), valueColor: differenceColor(total - day.previousTotal))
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
            Spacer(minLength: 8)
            Text(verbatim: value)
                .font(Theme.font(11, .semibold))
                .foregroundStyle(valueColor)
                .monospacedDigit()
        }
        .frame(width: 160)
    }

    /**
     * @method signedEuro
     * @description An amount with its sign, so a difference never rests on colour alone
     *
     * @param amount The euros
     * @returns The amount, written
     */
    private func signedEuro(_ amount: Double) -> String {
        guard amount.rounded() != 0 else {
            return Formatting.euro(0)
        }
        return (amount > 0 ? "+" : "−") + Formatting.euro(abs(amount))
    }

    /**
     * @method differenceColor
     * @description How a difference with the month before reads: spending more red, spending less green
     *
     * @param amount The euros
     * @returns Its colour
     */
    private func differenceColor(_ amount: Double) -> Color {
        guard amount.rounded() != 0 else {
            return Theme.text
        }
        return amount > 0 ? Theme.negative : Theme.positive
    }
}
