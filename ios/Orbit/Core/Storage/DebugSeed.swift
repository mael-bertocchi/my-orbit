#if DEBUG
import Foundation

/**
 * @type DebugSeed
 * @description The sample month the debug builds can start with, launched with `-demo` or `-demo-empty`. The
 * demonstration never touches the network: the sample operations stay in memory, and `DemoFigures` answers for the
 * server
 */
@MainActor
enum DebugSeed {

    /**
     * @method enterDemo
     * @description Replaces the budget with the sample month of the design handoff, dated around today
     *
     * @param store The store to fill
     * @returns The sample operations, for the session to serve
     */
    static func enterDemo(store: LocalStore) -> [Operation] {
        let calendar = BudgetMath.calendar
        let today = calendar.startOfDay(for: .now)
        let monthStart = BudgetMath.monthStart(today)

        /**
         * @function day
         * @description A day counted back from today, at a given hour
         *
         * @param offset How many days back
         * @param hour The hour of the day
         * @returns The date
         */
        func day(_ offset: Int, hour: Int = 12) -> Date {
            let base = calendar.date(byAdding: .day, value: -offset, to: today) ?? today
            return calendar.date(bySettingHour: hour, minute: 0, second: 0, of: base) ?? base
        }

        /**
         * @function dayOfMonth
         * @description A day of the current month, at a given hour
         *
         * @param number The day of the month
         * @param hour The hour of the day
         * @returns The date
         */
        func dayOfMonth(_ number: Int, hour: Int = 12) -> Date {
            let base = calendar.date(byAdding: .day, value: number - 1, to: monthStart) ?? monthStart
            return calendar.date(bySettingHour: hour, minute: 0, second: 0, of: base) ?? base
        }

        let usd = Currency.named("USD")
        let chf = Currency.named("CHF")

        let operations: [Operation] = [
            Operation(date: day(0, hour: 18), name: "Whole Foods", categoryId: "groceries", location: "Berlin Mitte", amount: 54.20, currencyCode: usd.code, rateToEuro: Currency.bankRate(usd.rateToEuro, code: usd.code)),
            Operation(date: day(0, hour: 9), name: "Deutsche Bahn", categoryId: "transport", location: "Hauptbahnhof", amount: 12.90),
            Operation(date: day(0, hour: 8), name: "The Barn Coffee", categoryId: "coffee", location: "Mitte", amount: 4.20),
            Operation(date: day(1, hour: 20), name: "Amazon", categoryId: "shopping", amount: 38, currencyCode: chf.code, rateToEuro: Currency.bankRate(chf.rateToEuro, code: chf.code), isOnline: true),
            Operation(date: day(1, hour: 21), name: "Trattoria Dinner", categoryId: "restaurant", location: "Kreuzberg", amount: 48),
            Operation(date: day(2, hour: 8), name: "Bonanza Coffee", categoryId: "coffee", location: "Prenzlauer Berg", amount: 4.50),
            Operation(date: day(2, hour: 22), name: "Klunkerkranich", categoryId: "bar", location: "Neukölln", amount: 18.50),
            Operation(date: day(3, hour: 19), name: "FitX Gym", categoryId: "selfcare", location: "Prenzlauer Berg", amount: 29.90),
            Operation(date: day(4, hour: 21), name: "Netflix", categoryId: "fun", amount: 12.99, isOnline: true),
            Operation(date: day(4, hour: 17), name: "REWE", categoryId: "groceries", location: "Prenzlauer Berg", amount: 31.40),

            Operation(date: dayOfMonth(16), name: "REWE", categoryId: "groceries", location: "Prenzlauer Berg", amount: 62.30),
            Operation(date: dayOfMonth(12), name: "Bio Company", categoryId: "groceries", location: "Kollwitzstraße", amount: 41.20),
            Operation(date: dayOfMonth(8), name: "Edeka", categoryId: "groceries", location: "Schönhauser Allee", amount: 58.90),
            Operation(date: dayOfMonth(3), name: "REWE", categoryId: "groceries", location: "Prenzlauer Berg", amount: 68.30),

            Operation(date: dayOfMonth(15), name: "Sushi Bar", categoryId: "restaurant", location: "Rosenthaler Platz", amount: 38.50),
            Operation(date: dayOfMonth(10), name: "Zenkichi", categoryId: "restaurant", location: "Mitte", amount: 52),
            Operation(date: dayOfMonth(5), name: "Burgermeister", categoryId: "restaurant", location: "Schlesisches Tor", amount: 22.50),
            Operation(date: dayOfMonth(2), name: "Café Kranzler", categoryId: "restaurant", location: "Charlottenburg", amount: 18),

            Operation(date: dayOfMonth(14, hour: 21), name: "Buck and Breck", categoryId: "bar", location: "Mitte", amount: 32),
            Operation(date: dayOfMonth(9, hour: 19), name: "Prater Garten", categoryId: "bar", location: "Prenzlauer Berg", amount: 24.50),

            Operation(date: dayOfMonth(16, hour: 8), name: "Five Elephant", categoryId: "coffee", location: "Kreuzberg", amount: 5.20),
            Operation(date: dayOfMonth(13, hour: 8), name: "Bonanza Coffee", categoryId: "coffee", location: "Prenzlauer Berg", amount: 4.50),
            Operation(date: dayOfMonth(11, hour: 9), name: "Companion Coffee", categoryId: "coffee", location: "Kreuzberg", amount: 4.60),
            Operation(date: dayOfMonth(7, hour: 8), name: "The Barn Coffee", categoryId: "coffee", location: "Mitte", amount: 4.80),
            Operation(date: dayOfMonth(5, hour: 9), name: "Five Elephant", categoryId: "coffee", location: "Kreuzberg", amount: 5.40),
            Operation(date: dayOfMonth(3, hour: 9), name: "Bonanza Coffee", categoryId: "coffee", location: "Prenzlauer Berg", amount: 4.50),

            Operation(date: dayOfMonth(1), name: "BVG Monthly", categoryId: "transport", location: "Berlin", amount: 49),
            Operation(date: dayOfMonth(11), name: "Deutsche Bahn", categoryId: "transport", location: "Hauptbahnhof", amount: 22.60),
            Operation(date: dayOfMonth(6), name: "Uber", categoryId: "transport", location: "Neukölln", amount: 11.50),

            Operation(date: dayOfMonth(14), name: "Zalando", categoryId: "shopping", amount: 89.90, isOnline: true),
            Operation(date: dayOfMonth(9), name: "Muji", categoryId: "shopping", location: "Alexanderplatz", amount: 34.50),
            Operation(date: dayOfMonth(4), name: "Dussmann", categoryId: "shopping", location: "Friedrichstraße", amount: 36),

            Operation(date: dayOfMonth(1, hour: 9), name: "Spotify", categoryId: "fun", amount: 10.99, isOnline: true),
            Operation(date: dayOfMonth(13), name: "Berghain", categoryId: "fun", location: "Friedrichshain", amount: 25),
            Operation(date: dayOfMonth(6, hour: 20), name: "Kino Babylon", categoryId: "fun", location: "Mitte", amount: 25.02)
        ]

        store.replaceAll(categories: Category.defaults, budget: BudgetSettings(monthlyLimit: 3000))
        return operations
    }

    /**
     * @method enterDemoEmpty
     * @description Starts from an empty budget, without queuing a reset for the server
     *
     * @param store The store to empty
     */
    static func enterDemoEmpty(store: LocalStore) {
        store.replaceAll(categories: Category.defaults, budget: .default)
    }
}

/**
 * @type DemoFigures
 * @description What the server would answer the demonstration, worked out from its sample operations: the pages of
 * History and the figures of the Statistics tab, without the period before
 */
@MainActor
enum DemoFigures {
    /**
     * @method page
     * @description A page of the operations matching the filters, the latest first
     *
     * @param operations The sample operations
     * @param query The filters
     * @param offset How many operations to skip
     * @param limit How many operations to read
     * @returns The page
     */
    static func page(_ operations: [Operation], query: OperationQuery, offset: Int, limit: Int) -> OperationPage {
        let matching = operations.filter { matches($0, query) }.sorted { $0.date > $1.date }
        return OperationPage(operations: Array(matching.dropFirst(offset).prefix(limit)), total: matching.count)
    }

    /**
     * @method matches
     * @description Whether an operation passes the filters
     *
     * @param operation The operation
     * @param query The filters
     * @returns Whether it does
     */
    private static func matches(_ operation: Operation, _ query: OperationQuery) -> Bool {
        let inCategory = query.categories.isEmpty || query.categories.contains(operation.categoryId)
        let inDays = (query.from.map { operation.day >= $0 } ?? true) && (query.to.map { operation.day <= $0 } ?? true)
        let found = query.query.isEmpty || operation.name.localizedCaseInsensitiveContains(query.query) || operation.whereabouts.localizedCaseInsensitiveContains(query.query) || query.queryCategories.contains(operation.categoryId)
        return inCategory && inDays && found
    }

    /**
     * @method spending
     * @description What operations spent, in all and per category
     *
     * @param operations The operations
     * @returns The euros spent
     */
    private static func spending(_ operations: [Operation]) -> Spending {
        let byCategory = operations.reduce(into: [String: Double]()) { totals, operation in
            totals[operation.categoryId, default: 0] += operation.euroAmount
        }
        return Spending(spent: operations.reduce(0) { $0 + $1.euroAmount }, byCategory: byCategory)
    }

    /**
     * @method steps
     * @description The keys of the curve's steps: each day of the month, each month of the year, or each month from the
     * first operation's to the current one
     *
     * @param period The span covered
     * @param start The period's first day
     * @param end The period's last day
     * @returns The keys, the first step first
     */
    private static func steps(_ period: StatisticsPeriod, start: Date, end: Date) -> [String] {
        guard period != .month else {
            return (0..<BudgetMath.daysIn(start)).compactMap { BudgetMath.calendar.date(byAdding: .day, value: $0, to: start) }.map { ExchangeRates.day(from: $0) }
        }
        let count = (BudgetMath.calendar.dateComponents([.month], from: start, to: end).month ?? 0) + 1
        return (0..<max(1, count)).map { BudgetMath.monthKey(BudgetMath.shiftMonth(start, by: $0)) }
    }

    /**
     * @method statistics
     * @description What a period spent, without the period before, as the server works it out
     *
     * @param operations The sample operations
     * @param period The span covered
     * @param anchor The month as `YYYY-MM` or the year as `YYYY` it covers, nil for everything
     * @param categories The categories counted, none for every category
     * @returns The figures
     */
    static func statistics(_ operations: [Operation], period: StatisticsPeriod, anchor: String?, categories: [String]) -> StatisticsFigures {
        let today = ExchangeRates.day(from: .now)
        let counted = operations.filter { categories.isEmpty || categories.contains($0.categoryId) }
        let first = BudgetMath.monthStart(counted.map(\.date).min() ?? .now)
        let start: Date = switch period {
        case .month: BudgetMath.date(ofKey: anchor ?? "") ?? BudgetMath.monthStart(.now)
        case .year: BudgetMath.date(ofKey: (anchor ?? "") + "-01") ?? BudgetMath.monthStart(.now)
        case .all: first
        }
        let next = period == .month ? BudgetMath.shiftMonth(start, by: 1) : period == .year ? BudgetMath.shiftMonth(start, by: 12) : BudgetMath.shiftMonth(.now, by: 1)
        let end = BudgetMath.calendar.date(byAdding: .day, value: -1, to: next) ?? start
        let from = ExchangeRates.day(from: start)
        let to = min(ExchangeRates.day(from: end), today)
        let inPeriod = counted.filter { $0.day >= from && $0.day <= to }
        let spent = spending(inPeriod)
        var total = 0.0
        let points = steps(period, start: start, end: end).map { key in
            let stepSpent = inPeriod.filter { $0.day.hasPrefix(key) }.reduce(0) { $0 + $1.euroAmount }
            total += stepSpent
            let isGone = key <= String(to.prefix(key.count))
            return StatisticsFigures.Point(key: key, spent: isGone ? stepSpent : nil, total: isGone ? total : nil, previousTotal: nil)
        }
        let byDay = Dictionary(grouping: inPeriod, by: \.day).mapValues { $0.reduce(0) { $0 + $1.euroAmount } }
        let busiest = byDay.max { $0.value < $1.value }.map { StatisticsFigures.DayTotal(day: $0.key, spent: $0.value) }
        let largest = inPeriod.sorted { $0.euroAmount > $1.euroAmount }.prefix(5).map { StatisticsFigures.LargestOperation(id: $0.id, name: $0.name, day: $0.day, categoryId: $0.categoryId, spent: $0.euroAmount) }
        let dayCount = (BudgetMath.calendar.dateComponents([.day], from: start, to: BudgetMath.date(ofKey: to) ?? start).day ?? 0) + 1
        let weeks = max(1, Double(dayCount) / 7)
        let habitual = inPeriod.filter { $0.recurringId == nil }
        let weekdays = [2, 3, 4, 5, 6, 7, 1].map { weekday in
            StatisticsFigures.Weekday(weekday: weekday - 1, average: habitual.filter { BudgetMath.calendar.component(.weekday, from: $0.date) == weekday }.reduce(0) { $0 + $1.euroAmount } / weeks)
        }
        let lastMonth = BudgetMath.date(ofKey: to) ?? .now
        let months = (0..<12).map { BudgetMath.shiftMonth(lastMonth, by: $0 - 11) }.map { month in
            StatisticsFigures.Month(month: BudgetMath.monthKey(month), isCurrent: BudgetMath.isSameMonth(month, .now), spent: spending(counted.filter { BudgetMath.isSameMonth($0.date, month) }).spent)
        }
        let online = habitual.filter(\.isOnline).reduce(0) { $0 + $1.euroAmount }
        let inPerson = habitual.filter { !$0.isOnline }.reduce(0) { $0 + $1.euroAmount }
        return StatisticsFigures(period: period, from: from, to: to, isUnderWay: to != ExchangeRates.day(from: end), today: today, dayCount: dayCount, operationCount: inPeriod.count, spent: spent.spent, byCategory: spent.byCategory, previous: nil, points: points, largest: Array(largest), busiestDay: busiest, weekdays: weekdays, online: online, inPerson: inPerson, months: months)
    }
}
#endif
