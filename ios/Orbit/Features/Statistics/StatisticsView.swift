import Charts
import SwiftUI

/**
 * @class StatisticsView
 * @description The Statistics tab: for a month, a year or everything, and for every category or the ones picked, what
 * was spent against the period before, its curve, its breakdown by category, a few figures at a glance, the costliest
 * operations, the habits and the twelve months up to it. The server works the figures out; they are read again
 * whenever its budget changes, and the operations logged on the device that haven't reached it count too
 */
struct StatisticsView: View {
    var onOpenCategory: (String, DayRange) -> Void = { _, _ in } /*!< Opens a category's operations of some days in the Operations tab */
    var onNewOperation: () -> Void = {} /*!< Opens the operation sheet on a new operation */

    @Environment(LocalStore.self) private var store /*!< The budget, for the categories and the changes waiting */
    @Environment(Preferences.self) private var preferences /*!< The device's settings, for the haptics */
    @Environment(ApplicationSession.self) private var session /*!< The session, which reads the figures from the server */

    @State private var period: StatisticsPeriod = .month /*!< The span shown */
    @State private var month: Date = BudgetMath.monthStart(.now) /*!< The month shown, by month */
    @State private var year: Int = BudgetMath.calendar.component(.year, from: .now) /*!< The year shown, by year */
    @State private var filter: HistoryFilter = .all /*!< The categories counted */
    @State private var figures: StatisticsFigures? /*!< The figures, as the server worked them out */
    @State private var figuresRequest: Request? /*!< What the figures were read for */
    @State private var failure: String? /*!< Why they couldn't be read, nil when they could */

    /**
     * @class Request
     * @description What the figures are read for: the period, the month or year it covers, and the categories counted
     */
    private struct Request: Hashable {
        var period: StatisticsPeriod /*!< The span */
        var anchor: String? /*!< The month or year, nil for everything */
        var categories: [String] /*!< The categories counted, none for every category */
    }

    /**
     * @class ReloadKey
     * @description What the figures are read again on: the request, the server's revision, and the changes waiting on
     * the device, each of which the server counts once it leaves the queue
     */
    private struct ReloadKey: Hashable {
        var request: Request /*!< What is read */
        var revision: Int /*!< The server's revision */
        var pendingCount: Int /*!< How many changes wait on the device */
    }

    /**
     * @method body
     * @description The tab
     */
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                header
                    .padding(.bottom, 12)

                filters
                    .padding(.bottom, 18)

                if let figures = shownFigures {
                    content(figures)
                } else if let failure {
                    EmptyStateCard(message: failure)
                } else {
                    ProgressView()
                        .tint(Theme.accent)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 24)
                }
            }
            .padding(.top, 8)
            .padding(.horizontal, Theme.screenPadding)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .scrollTopBlur()
        .task(id: ReloadKey(request: request, revision: store.revision, pendingCount: store.pending.count)) {
            await readFigures()
        }
    }

    /**
     * @method request
     * @description What the figures shown are read for
     */
    private var request: Request {
        let anchor: String? = switch period {
        case .month: BudgetMath.monthKey(month)
        case .year: String(format: "%04d", year)
        case .all: nil
        }
        return Request(period: period, anchor: anchor, categories: filter.categoryIds.sorted())
    }

    /**
     * @method readFigures
     * @description Reads the figures from the server
     */
    private func readFigures() async {
        let request = self.request
        do {
            let read = try await session.statistics(period: request.period, anchor: request.anchor, categories: request.categories)
            guard !Task.isCancelled else {
                return
            }
            figures = read
            figuresRequest = request
            failure = nil
        } catch is CancellationError {
            return
        } catch {
            failure = error.userMessage
        }
    }

    /**
     * @method shownFigures
     * @description The figures of what is shown, nil until they are read
     */
    private var shownFigures: StatisticsFigures? {
        figuresRequest == request ? figures : nil
    }

    /**
     * @method header
     * @description The month or year stepper, or the first month for everything, and the new operation button
     */
    private var header: some View {
        HStack(alignment: .center, spacing: 10) {
            switch period {
            case .month:
                StepperButton(title: Formatting.monthWithYear(month), onBack: { step(-1) }, onForward: { step(1) }, forwardEnabled: month < BudgetMath.monthStart(.now))
            case .year:
                StepperButton(title: String(year), onBack: { step(-1) }, onForward: { step(1) }, forwardEnabled: year < BudgetMath.calendar.component(.year, from: .now))
            case .all:
                Text(verbatim: shownFigures.flatMap { BudgetMath.date(ofKey: $0.from) }.map { String(appLocalized: "Since \(Formatting.monthWithYearInSentence($0))") } ?? "")
                    .font(Theme.font(15, .semibold))
                    .foregroundStyle(Theme.text)
                    .frame(height: 34)
            }
            Spacer(minLength: 8)
            HeaderAddButton {
                preferences.tap()
                onNewOperation()
            }
        }
    }

    /**
     * @method filters
     * @description The one row of filters, scrolling sideways: the period, then the categories to count, several at
     * once, All counting every one
     */
    private var filters: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                Picker(String(appLocalized: "Period"), selection: $period.animation(.easeOut(duration: 0.2))) {
                    Text("Month").tag(StatisticsPeriod.month)
                    Text("Year").tag(StatisticsPeriod.year)
                    Text("Everything").tag(StatisticsPeriod.all)
                }
                .pickerStyle(.segmented)
                .fixedSize()
                Rectangle()
                    .fill(Theme.divider)
                    .frame(width: 1, height: 18)
                FilterChip(title: String(appLocalized: "All"), isActive: filter.isAll) {
                    select(.all)
                }
                ForEach(store.categories) { category in
                    FilterChip(title: category.title, isActive: filter.categoryIds.contains(category.id)) {
                        select(filter.toggling(category.id))
                    }
                }
            }
            .padding(.horizontal, Theme.screenPadding)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -Theme.screenPadding)
    }

    /**
     * @method content
     * @description Every section of the figures
     *
     * @param figures The figures
     */
    @ViewBuilder
    private func content(_ figures: StatisticsFigures) -> some View {
        let total = spending(figures)

        TotalSection(eyebrow: eyebrow(figures), spent: total.spent, comparison: comparison(figures, spent: total.spent))

        StatisticsCurve(points: points(figures), currentLabel: currentLabel, previousLabel: previousLabel(figures), color: Theme.accent)
            .frame(height: 240)
            .padding(16)
            .glassCard()
            .padding(.top, 16)

        SectionLabel(String(appLocalized: "Breakdown"))
            .padding(.top, 26)
        SectionNote(text: String(appLocalized: "By category, over the period."))
            .padding(.top, 4)
            .padding(.bottom, 10)
        BreakdownCard(shares: shares(total), spent: total.spent, onSelect: { openCategory($0, figures) })

        SectionLabel(String(appLocalized: "At a glance"))
            .padding(.top, 26)
        SectionNote(text: String(appLocalized: "The period in four figures."))
            .padding(.top, 4)
            .padding(.bottom, 10)
        GlanceCard(figures: figures, spent: total.spent, previousName: previousName(figures))

        if !figures.largest.isEmpty {
            SectionLabel(String(appLocalized: "Largest expenses"))
                .padding(.top, 26)
            SectionNote(text: String(appLocalized: "The five costliest operations."))
                .padding(.top, 4)
                .padding(.bottom, 10)
            LargestCard(operations: figures.largest, categories: store.categories)
        }

        SectionLabel(String(appLocalized: "Habits"))
            .padding(.top, 26)
        SectionNote(text: String(appLocalized: "A weekday on average, recurring expenses left out."))
            .padding(.top, 4)
            .padding(.bottom, 10)
        HabitsCard(figures: figures)

        SectionLabel(String(appLocalized: "Month by month"))
            .padding(.top, 26)
        SectionNote(text: String(appLocalized: "The last twelve months."))
            .padding(.top, 4)
            .padding(.bottom, 10)
        MonthBarsChart(months: figures.months)
            .frame(height: 210)
            .padding(16)
            .glassCard()
    }

    /**
     * @method spending
     * @description What the period spent, in all and per category: the server's figures, moved by the changes made on
     * the device that haven't reached it
     *
     * @param figures The figures
     * @returns The euros spent
     */
    private func spending(_ figures: StatisticsFigures) -> Spending {
        let pending = store.pendingOperations
        let change = pending.spendingChange(from: figures.from, to: figures.to, categories: request.categories)
        let sent = pending.deletesEvery ? Spending(spent: 0, byCategory: [:]) : Spending(spent: figures.spent, byCategory: figures.byCategory)
        return Spending(spent: sent.spent + change.spent, byCategory: sent.byCategory.merging(change.byCategory, uniquingKeysWith: +))
    }

    /**
     * @method points
     * @description The curve as the server worked it out, its period's line moved by the changes made on the device that
     * haven't reached it
     *
     * @param figures The figures
     * @returns The steps, the first first
     */
    private func points(_ figures: StatisticsFigures) -> [StatisticsFigures.Point] {
        let pending = store.pendingOperations
        let daily = pending.dailyChange(from: figures.from, to: figures.to, categories: request.categories)
        var change = 0.0
        return figures.points.map { point in
            let stepChange = daily.filter { $0.key.hasPrefix(point.key) }.values.reduce(0, +)
            change += stepChange
            guard let spent = point.spent, let total = point.total else {
                return point
            }
            let base = pending.deletesEvery ? (spent: 0.0, total: 0.0) : (spent: spent, total: total)
            return StatisticsFigures.Point(key: point.key, spent: base.spent + stepChange, total: base.total + change, previousTotal: point.previousTotal)
        }
    }

    /**
     * @method shares
     * @description The categories that spent over the period, the costliest first and Miscellaneous always last
     *
     * @param spending What the period spent
     * @returns The categories with what each spent
     */
    private func shares(_ spending: Spending) -> [CategoryShare] {
        let shares = store.categories.map { CategoryShare(category: $0, spent: spending.byCategory[$0.id] ?? 0) }.filter { $0.spent > 0.005 }
        return shares.sorted { ($0.isMiscellaneous ? 1 : 0, -$0.spent) < ($1.isMiscellaneous ? 1 : 0, -$1.spent) }
    }

    /**
     * @method isCurrent
     * @description Whether the month or year shown is the current one
     */
    private var isCurrent: Bool {
        switch period {
        case .month: BudgetMath.isSameMonth(month, .now)
        case .year: year == BudgetMath.calendar.component(.year, from: .now)
        case .all: true
        }
    }

    /**
     * @method eyebrow
     * @description What the total is: spent this month or year, in a past one, or since the first operation
     *
     * @param figures The figures
     * @returns The title
     */
    private func eyebrow(_ figures: StatisticsFigures) -> String {
        switch period {
        case .month:
            return isCurrent ? String(appLocalized: "Spent this month") : String(appLocalized: "Spent in \(Formatting.monthInSentence(month))")
        case .year:
            return isCurrent ? String(appLocalized: "Spent this year") : String(appLocalized: "Spent in \(String(year))")
        case .all:
            return BudgetMath.date(ofKey: figures.from).map { String(appLocalized: "Spent since \(Formatting.monthWithYearInSentence($0))") } ?? String(appLocalized: "Spent")
        }
    }

    /**
     * @method currentLabel
     * @description The period's name, in the curve's tooltip
     */
    private var currentLabel: String {
        switch period {
        case .month: Formatting.monthTitle(month)
        case .year: String(year)
        case .all: String(appLocalized: "Spent")
        }
    }

    /**
     * @method previousLabel
     * @description The period before's name, in the curve's tooltip, nil without one
     *
     * @param figures The figures
     * @returns The name
     */
    private func previousLabel(_ figures: StatisticsFigures) -> String? {
        guard let previous = figures.previous else {
            return nil
        }
        return period == .month ? BudgetMath.date(ofKey: previous.from).map(Formatting.monthTitle) : String(previous.from.prefix(4))
    }

    /**
     * @method previousName
     * @description The period before's name inside a sentence, nil without one
     *
     * @param figures The figures
     * @returns The name
     */
    private func previousName(_ figures: StatisticsFigures) -> String? {
        guard let previous = figures.previous else {
            return nil
        }
        return period == .month ? BudgetMath.date(ofKey: previous.from).map(Formatting.monthInSentence) : String(previous.from.prefix(4))
    }

    /**
     * @method comparison
     * @description How the total compares with the period before, to the same day while the period is under way, nil
     * without a period before
     *
     * @param figures The figures
     * @param spent What the period spent
     * @returns The comparison
     */
    private func comparison(_ figures: StatisticsFigures, spent: Double) -> Comparison? {
        guard let previous = figures.previous, let name = previousName(figures) else {
            return nil
        }
        let difference = spent - previous.spent
        guard difference.rounded() != 0 else {
            return Comparison(difference: 0, text: figures.isUnderWay ? String(appLocalized: "As much as \(name) by the same day") : String(appLocalized: "As much as \(name)"))
        }
        return Comparison(difference: difference, text: figures.isUnderWay ? String(appLocalized: "against \(name) by the same day") : String(appLocalized: "against \(name)"))
    }

    /**
     * @method openCategory
     * @description Shows a category's operations over the period in the Operations tab
     *
     * @param category The category
     * @param figures The figures, for the days
     */
    private func openCategory(_ category: Category, _ figures: StatisticsFigures) {
        guard let from = BudgetMath.date(ofKey: figures.from), let to = BudgetMath.date(ofKey: figures.to) else {
            return
        }
        preferences.tap()
        onOpenCategory(category.id, DayRange(from, to))
    }

    /**
     * @method select
     * @description Applies a category filter
     *
     * @param next The filter
     */
    private func select(_ next: HistoryFilter) {
        preferences.tap()
        withAnimation(.easeOut(duration: 0.2)) {
            filter = next
        }
    }

    /**
     * @method step
     * @description Shows the previous or the next month or year
     *
     * @param direction -1 for the previous one, 1 for the next
     */
    private func step(_ direction: Int) {
        preferences.tap()
        withAnimation(.easeOut(duration: 0.25)) {
            if period == .month {
                month = BudgetMath.shiftMonth(month, by: direction)
            } else {
                year += direction
            }
        }
    }
}

/**
 * @class Comparison
 * @description How a total compares with the period before
 */
private struct Comparison {
    let difference: Double /*!< The euros spent more, negative when less, 0 for as much */
    let text: String /*!< What it is compared with */
}

/**
 * @class CategoryShare
 * @description What a category spent over the period
 */
private struct CategoryShare: Identifiable {
    let category: Category /*!< The category */
    let spent: Double /*!< Euros spent */

    var id: String { category.id } /*!< Its identifier, the category's */
    var isMiscellaneous: Bool { category.id == "administrative" } /*!< Whether it is Miscellaneous, which always comes last */
}

/**
 * @class SectionNote
 * @description The small text under a section's title, saying what it measures
 */
private struct SectionNote: View {
    let text: String /*!< The note */

    /**
     * @method body
     * @description The note
     */
    var body: some View {
        Text(verbatim: text)
            .font(Theme.font(12))
            .foregroundStyle(Theme.muted)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/**
 * @class TotalSection
 * @description What the period spent, and how it compares with the period before
 */
private struct TotalSection: View {
    let eyebrow: String /*!< What the total is */
    let spent: Double /*!< Euros spent */
    let comparison: Comparison? /*!< How it compares with the period before, if there is one */

    /**
     * @method body
     * @description The section
     */
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(eyebrow.uppercased())
                .font(Theme.font(11))
                .kerning(0.88)
                .foregroundStyle(Theme.muted)
            Text(verbatim: Formatting.euro(spent))
                .font(Theme.font(40, .semibold))
                .tracking(-0.8)
                .foregroundStyle(Theme.text)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            if let comparison {
                comparisonText(comparison)
                    .font(Theme.font(13))
                    .foregroundStyle(Theme.muted)
            }
        }
        .accessibilityElement(children: .combine)
    }

    /**
     * @method comparisonText
     * @description The difference with the period before, coloured and signed, followed by what it is compared with
     *
     * @param comparison The comparison
     * @returns The text
     */
    private func comparisonText(_ comparison: Comparison) -> Text {
        guard comparison.difference != 0 else {
            return Text(verbatim: comparison.text)
        }
        let difference = Text(verbatim: Formatting.signedEuro(comparison.difference)).foregroundStyle(Theme.difference(comparison.difference)).fontWeight(.semibold)
        return Text("\(difference) \(comparison.text)")
    }
}

/**
 * @class BreakdownCard
 * @description What each category spent over the period, as a ring and as rows, the costliest first; touching a row
 * opens its operations
 */
private struct BreakdownCard: View {
    let shares: [CategoryShare] /*!< The categories that spent, in order */
    let spent: Double /*!< What the period spent in all */
    let onSelect: (Category) -> Void /*!< Opens a category's operations */

    /**
     * @method body
     * @description The card
     */
    var body: some View {
        if shares.isEmpty {
            EmptyStateCard(message: String(appLocalized: "Nothing spent over this period."))
        } else {
            VStack(spacing: 0) {
                Chart(shares) { share in
                    SectorMark(angle: .value("Spent", share.spent), innerRadius: .ratio(0.74), angularInset: 1.2)
                        .foregroundStyle(share.category.color)
                        .cornerRadius(2)
                }
                .chartLegend(.hidden)
                .frame(height: 180)
                .overlay {
                    VStack(spacing: 2) {
                        Text(verbatim: Formatting.euro(spent))
                            .font(Theme.font(18, .semibold))
                            .foregroundStyle(Theme.text)
                        Text(verbatim: shares.count != 1 ? String(appLocalized: "\(shares.count) categories") : String(appLocalized: "1 category"))
                            .font(Theme.font(11))
                            .foregroundStyle(Theme.muted)
                    }
                }
                .padding(.vertical, 18)
                .accessibilityHidden(true)

                ForEach(shares) { share in
                    RowDivider()
                    Button {
                        onSelect(share.category)
                    } label: {
                        ShareRow(share: share, total: spent)
                    }
                    .buttonStyle(.plain)
                }
            }
            .glassCard()
        }
    }
}

/**
 * @class ShareRow
 * @description A category, its share of the period and what it spent
 */
private struct ShareRow: View {
    let share: CategoryShare /*!< The category and what it spent */
    let total: Double /*!< What the period spent in all */

    /**
     * @method body
     * @description The row
     */
    var body: some View {
        HStack(spacing: 11) {
            IconTile(symbol: share.category.symbol, color: share.category.color)
            Text(share.category.title)
                .font(Theme.font(14))
                .foregroundStyle(Theme.text)
                .lineLimit(1)
            Spacer(minLength: 8)
            Text(verbatim: Formatting.percent(total > 0 ? share.spent / total : 0))
                .font(Theme.font(12))
                .foregroundStyle(Theme.muted)
                .monospacedDigit()
            Text(verbatim: Formatting.euro(share.spent))
                .font(Theme.font(14, .semibold))
                .foregroundStyle(Theme.text)
                .monospacedDigit()
        }
        .padding(.vertical, 10)
        .padding(.horizontal, 14)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

/**
 * @class GlanceCard
 * @description A few figures of the period, as rows like the largest expenses': how many operations, against the period
 * before, what a day and an operation cost on average, and the day that cost the most
 */
private struct GlanceCard: View {
    let figures: StatisticsFigures /*!< The figures */
    let spent: Double /*!< What the period spent */
    let previousName: String? /*!< The period before's name inside a sentence, nil without one */

    /**
     * @method body
     * @description The card
     */
    var body: some View {
        VStack(spacing: 0) {
            row(symbol: "receipt", label: String(appLocalized: "Operations"), value: "\(figures.operationCount)", note: previousCount)
            RowDivider()
            row(symbol: "calendar", label: String(appLocalized: "A day"), value: figures.dayCount > 0 ? Formatting.euro(spent / Double(figures.dayCount)) : "•", note: String(appLocalized: "on average"))
            RowDivider()
            row(symbol: "tag", label: String(appLocalized: "An operation"), value: figures.operationCount > 0 ? Formatting.euro(spent / Double(figures.operationCount)) : "•", note: String(appLocalized: "on average"))
            RowDivider()
            row(symbol: "flame", label: String(appLocalized: "Busiest day"), value: figures.busiestDay.map { Formatting.euro($0.spent) } ?? "•", note: figures.busiestDay.flatMap { BudgetMath.date(ofKey: $0.day) }.map(Formatting.dayShort))
        }
        .glassCard()
    }

    /**
     * @method row
     * @description One figure: its icon, its label with a line under it, and the figure on the right
     *
     * @param symbol The SF Symbol drawn
     * @param label What the figure is
     * @param value The figure
     * @param note What it is measured on, if worth saying
     * @returns The row
     */
    private func row(symbol: String, label: String, value: String, note: String?) -> some View {
        HStack(spacing: 11) {
            IconTile(symbol: symbol, color: Theme.accent)
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: label)
                    .font(Theme.font(14))
                    .foregroundStyle(Theme.text)
                    .lineLimit(1)
                if let note {
                    Text(verbatim: note)
                        .font(Theme.font(11))
                        .foregroundStyle(Theme.muted)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 8)
            Text(verbatim: value)
                .font(Theme.font(14, .semibold))
                .foregroundStyle(Theme.text)
                .monospacedDigit()
        }
        .padding(.vertical, 10)
        .padding(.horizontal, 14)
        .accessibilityElement(children: .combine)
    }

    /**
     * @method previousCount
     * @description How many operations the period before had, to the same day while the period is under way
     */
    private var previousCount: String? {
        guard let previous = figures.previous, let previousName else {
            return nil
        }
        return figures.isUnderWay ? String(appLocalized: "\(previous.operationCount) in \(previousName) by this date") : String(appLocalized: "\(previous.operationCount) in \(previousName)")
    }
}

/**
 * @class LargestCard
 * @description The costliest operations of the period, the costliest first
 */
private struct LargestCard: View {
    let operations: [StatisticsFigures.LargestOperation] /*!< The operations */
    let categories: [Category] /*!< The categories, for the icons */

    /**
     * @method body
     * @description The card
     */
    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(operations.enumerated()), id: \.element.id) { index, operation in
                if index > 0 {
                    RowDivider()
                }
                row(operation)
            }
        }
        .glassCard()
    }

    /**
     * @method row
     * @description An operation: its category's icon, its name, its day and what it cost
     *
     * @param operation The operation
     * @returns The row
     */
    private func row(_ operation: StatisticsFigures.LargestOperation) -> some View {
        let category = categories.first { $0.id == operation.categoryId }
        return HStack(spacing: 11) {
            IconTile(symbol: category?.symbol ?? "questionmark", color: category?.color ?? Theme.muted)
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: operation.name)
                    .font(Theme.font(14))
                    .foregroundStyle(Theme.text)
                    .lineLimit(1)
                Text(verbatim: BudgetMath.date(ofKey: operation.day).map(Formatting.dayShort) ?? operation.day)
                    .font(Theme.font(11))
                    .foregroundStyle(Theme.muted)
            }
            Spacer(minLength: 8)
            Text(verbatim: Formatting.euroPrecise(operation.spent))
                .font(Theme.font(14, .semibold))
                .foregroundStyle(Theme.text)
                .monospacedDigit()
        }
        .padding(.vertical, 10)
        .padding(.horizontal, 14)
        .accessibilityElement(children: .combine)
    }
}

/**
 * @class HabitsCard
 * @description What each weekday of the period cost on average, the costliest drawn stronger, and the share paid online
 */
private struct HabitsCard: View {
    let figures: StatisticsFigures /*!< The figures */

    /**
     * @method body
     * @description The card
     */
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(spacing: 7) {
                ForEach(figures.weekdays) { entry in
                    WeekdayRow(entry: entry, busiest: busiest)
                }
            }
            Text("Payment")
                .font(Theme.font(12, .semibold))
                .foregroundStyle(Theme.muted)
                .padding(.top, 18)
            PaymentSplit(onlineShare: onlineShare)
                .padding(.top, 8)
        }
        .padding(16)
        .glassCard()
    }

    /**
     * @method busiest
     * @description What the costliest weekday cost on average, the bars' full length
     */
    private var busiest: Double {
        max(1, figures.weekdays.map(\.average).max() ?? 0)
    }

    /**
     * @method onlineShare
     * @description The share paid online, between 0 and 1
     */
    private var onlineShare: Double {
        let total = figures.online + figures.inPerson
        return total > 0 ? figures.online / total : 0
    }
}

/**
 * @class WeekdayRow
 * @description A weekday's average spending as a bar, the costliest one drawn stronger
 */
private struct WeekdayRow: View {
    let entry: StatisticsFigures.Weekday /*!< The weekday */
    let busiest: Double /*!< What the costliest weekday spends, the bar's full length */

    /**
     * @method body
     * @description The row
     */
    var body: some View {
        HStack(spacing: 10) {
            Text(verbatim: Formatting.weekdayShort(entry.weekday + 1))
                .font(Theme.font(12))
                .foregroundStyle(Theme.muted)
                .frame(width: 38, alignment: .leading)
            TrackBar(progress: entry.average / busiest, color: Theme.accent.opacity(entry.average >= busiest ? 1 : 0.55))
            Text(verbatim: Formatting.euro(entry.average))
                .font(Theme.font(12, .medium))
                .foregroundStyle(Theme.text)
                .monospacedDigit()
                .frame(width: 52, alignment: .trailing)
        }
        .accessibilityElement(children: .combine)
    }
}

/**
 * @class PaymentSplit
 * @description The share spent online against in person, as one split bar with both shares named
 */
private struct PaymentSplit: View {
    let onlineShare: Double /*!< The share spent online, between 0 and 1 */

    /**
     * @method body
     * @description The split
     */
    var body: some View {
        VStack(spacing: 8) {
            GeometryReader { proxy in
                HStack(spacing: 2) {
                    Capsule()
                        .fill(Theme.accent)
                        .frame(width: max(0, (proxy.size.width - 2) * onlineShare))
                    Capsule()
                        .fill(Theme.accent.opacity(0.35))
                }
            }
            .frame(height: Theme.trackHeight)

            HStack {
                share(symbol: "globe", title: String(appLocalized: "Online"), value: onlineShare, color: Theme.accent)
                Spacer(minLength: 8)
                share(symbol: "mappin.and.ellipse", title: String(appLocalized: "In person"), value: 1 - onlineShare, color: Theme.muted)
            }
        }
        .accessibilityElement(children: .combine)
    }

    /**
     * @method share
     * @description One share, with its icon and name
     *
     * @param symbol The SF Symbol drawn
     * @param title What the share is
     * @param value The share, between 0 and 1
     * @param color The icon's colour
     * @returns The share
     */
    private func share(symbol: String, title: String, value: Double, color: Color) -> some View {
        HStack(spacing: 5) {
            Image(systemName: symbol)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(color)
            Text(verbatim: title)
                .font(Theme.font(12))
                .foregroundStyle(Theme.muted)
            Text(verbatim: Formatting.percent(value))
                .font(Theme.font(12, .semibold))
                .foregroundStyle(Theme.text)
                .monospacedDigit()
        }
    }
}

/**
 * @class MonthBarsChart
 * @description What each month spent as a bar, the month under way drawn lighter, and the average of the finished
 * months as a dashed line. Touching a month reads what it spent
 */
private struct MonthBarsChart: View {
    let months: [StatisticsFigures.Month] /*!< The months, the oldest first */

    @State private var selectedKey: String? /*!< The month being touched */

    /**
     * @method body
     * @description The chart
     */
    var body: some View {
        Chart {
            if let selected {
                RuleMark(x: .value("Month", selected.month))
                    .foregroundStyle(Theme.divider)
                    .lineStyle(StrokeStyle(lineWidth: 24))
                    .annotation(position: .top, overflowResolution: .init(x: .fit(to: .chart), y: .disabled)) {
                        tooltip(for: selected)
                    }
            }
            ForEach(months) { month in
                BarMark(x: .value("Month", month.month), y: .value("Spent", month.spent), width: .ratio(0.62))
                    .foregroundStyle(Theme.accent.opacity(month.isCurrent ? 0.4 : 1))
                    .cornerRadius(4)
            }
            if let average {
                RuleMark(y: .value("Average", average))
                    .foregroundStyle(Theme.neutral400)
                    .lineStyle(StrokeStyle(lineWidth: 1.5, dash: [4, 4]))
            }
        }
        .chartXScale(domain: months.map(\.month))
        .chartXSelection(value: $selectedKey)
        .chartXAxis {
            AxisMarks(values: labelledKeys) { value in
                AxisValueLabel {
                    if let key = value.as(String.self), let date = BudgetMath.date(ofKey: key) {
                        Text(verbatim: Formatting.monthShort(date))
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
        .safeAreaInset(edge: .top, spacing: 12) {
            legend
        }
        .accessibilityLabel(months.map { title($0) + " " + Formatting.euro($0.spent) }.joined(separator: ", "))
    }

    /**
     * @method average
     * @description The average of the finished months, nil without any
     */
    private var average: Double? {
        let finished = months.filter { !$0.isCurrent }
        return finished.isEmpty ? nil : finished.reduce(0) { $0 + $1.spent } / Double(finished.count)
    }

    /**
     * @method labelledKeys
     * @description The months the axis names: every other one past six months, the latest kept, so the names never
     * overlap
     */
    private var labelledKeys: [String] {
        let every = months.count > 6 ? 2 : 1
        return months.enumerated().filter { (months.count - 1 - $0.offset) % every == 0 }.map(\.element.month)
    }

    /**
     * @method selected
     * @description The month being touched
     */
    private var selected: StatisticsFigures.Month? {
        months.first { $0.month == selectedKey }
    }

    /**
     * @method title
     * @description A month's name with its year
     *
     * @param month The month
     * @returns The name
     */
    private func title(_ month: StatisticsFigures.Month) -> String {
        BudgetMath.date(ofKey: month.month).map(Formatting.monthWithYear) ?? month.month
    }

    /**
     * @method tooltip
     * @description What the month being touched spent
     *
     * @param month The month
     * @returns The tooltip
     */
    private func tooltip(for month: StatisticsFigures.Month) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(verbatim: title(month))
                .font(Theme.font(11, .semibold))
                .foregroundStyle(Theme.text)
            HStack(spacing: 6) {
                Text("Spent")
                    .font(Theme.font(11))
                    .foregroundStyle(Theme.muted)
                Spacer(minLength: 8)
                Text(verbatim: Formatting.euro(month.spent))
                    .font(Theme.font(11, .semibold))
                    .foregroundStyle(Theme.text)
                    .monospacedDigit()
            }
            .frame(width: 140)
        }
        .padding(.vertical, 6)
        .padding(.horizontal, 9)
        .glassCard(radius: Theme.controlRadius)
    }

    /**
     * @method legend
     * @description What the marks stand for, so they never rest on colour alone
     */
    private var legend: some View {
        HStack(spacing: 12) {
            legendItem(title: String(appLocalized: "Spent")) {
                RoundedRectangle(cornerRadius: 2).fill(Theme.accent).frame(width: 9, height: 9)
            }
            if months.contains(where: \.isCurrent) {
                legendItem(title: String(appLocalized: "Under way")) {
                    RoundedRectangle(cornerRadius: 2).fill(Theme.accent.opacity(0.4)).frame(width: 9, height: 9)
                }
            }
            if average != nil {
                legendItem(title: String(appLocalized: "Average")) {
                    Path { path in
                        path.move(to: CGPoint(x: 1, y: 1))
                        path.addLine(to: CGPoint(x: 13, y: 1))
                    }
                    .stroke(Theme.neutral400, style: StrokeStyle(lineWidth: 2, dash: [3, 3]))
                    .frame(width: 14, height: 2)
                }
            }
            Spacer(minLength: 0)
        }
    }

    /**
     * @method legendItem
     * @description A small drawing of a mark, with its name
     *
     * @param title The mark's name
     * @param swatch The mark, drawn small
     * @returns The item
     */
    private func legendItem(title: String, @ViewBuilder swatch: () -> some View) -> some View {
        HStack(spacing: 5) {
            swatch()
            Text(verbatim: title)
                .font(Theme.font(10))
                .foregroundStyle(Theme.muted)
        }
    }
}
