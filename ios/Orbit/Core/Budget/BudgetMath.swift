import Foundation

/**
 * @class CategorySpend
 * @description A category against its limit in one month
 */
struct CategorySpend: Identifiable, Equatable {
    var category: Category /*!< The category */
    var spent: Double /*!< What was spent in it, in euros */
    var limit: Double /*!< Its limit for the month */

    var id: String { category.id } /*!< Its identifier, the category's */
    var isOverBudget: Bool { spent > limit && limit > 0 } /*!< Whether more than the limit was spent */

    /**
     * @method progress
     * @description How much of the limit is spent, between 0 and 1; full when something was spent without a limit
     */
    var progress: Double {
        guard limit > 0 else {
            return spent > 0 ? 1 : 0
        }
        return min(1, spent / limit)
    }
}

/**
 * @class MonthSummary
 * @description A month's main figures
 */
struct MonthSummary: Equatable {
    var limit: Double /*!< The month's budget */
    var spent: Double /*!< What was spent, in euros */
    var daysLeft: Int /*!< The days left in the month, today included */
    var dayCount: Int /*!< How many days the month has */

    var left: Double { limit - spent } /*!< What is left to spend, negative once overspent */

    /**
     * @method perDay
     * @description What is left to spend per remaining day
     */
    var perDay: Double {
        guard daysLeft > 0 else {
            return 0
        }
        return max(0, left) / Double(daysLeft)
    }

    /**
     * @method dailyAverage
     * @description What was spent on average each day of the month
     */
    var dailyAverage: Double {
        guard dayCount > 0 else {
            return 0
        }
        return spent / Double(dayCount)
    }
}

/**
 * @class DayGroup
 * @description The operations of one day, for History
 */
struct DayGroup: Identifiable, Equatable {
    var date: Date /*!< The day, at midnight */
    var operations: [Operation] /*!< Its operations, latest first */

    var id: Date { date } /*!< Its identifier, the day */

    /**
     * @method spent
     * @description What the day spent, in euros
     */
    var spent: Double {
        operations.reduce(0) { $0 + $1.euroAmount }
    }
}

/**
 * @type BudgetMath
 * @description The budget's arithmetic, as pure functions of the figures the server works out and the budget: months,
 * days left, totals and groups
 */
enum BudgetMath {

    /**
     * @method calendar
     * @description The calendar months are measured in, weeks starting on Monday
     */
    static var calendar: Calendar {
        var calendar = Calendar.current
        calendar.firstWeekday = 2
        return calendar
    }

    /**
     * @method monthKey
     * @description A month's key, as `YYYY-MM`
     *
     * @param date Any day of the month
     * @returns The key
     */
    static func monthKey(_ date: Date) -> String {
        let components = calendar.dateComponents([.year, .month], from: date)
        return String(format: "%04d-%02d", components.year ?? 0, components.month ?? 0)
    }

    /**
     * @method monthStart
     * @description The first day of a date's month
     *
     * @param date The date
     * @returns The month's first day, at midnight
     */
    static func monthStart(_ date: Date) -> Date {
        calendar.date(from: calendar.dateComponents([.year, .month], from: date)) ?? date
    }

    /**
     * @method shiftMonth
     * @description The first day of a month before or after
     *
     * @param date Any day of the starting month
     * @param months How many months to move, negative to go back
     * @returns The first day of that month
     */
    static func shiftMonth(_ date: Date, by months: Int) -> Date {
        calendar.date(byAdding: .month, value: months, to: monthStart(date)) ?? date
    }

    /**
     * @method isSameMonth
     * @description Whether two dates fall in the same month
     *
     * @param lhs One date
     * @param rhs The other
     * @returns Whether they do
     */
    static func isSameMonth(_ lhs: Date, _ rhs: Date) -> Bool {
        calendar.isDate(lhs, equalTo: rhs, toGranularity: .month)
    }

    /**
     * @method isPastMonth
     * @description Whether a month is over: it keeps a budget of its own, while the current month and the next ones
     * share the live one
     *
     * @param month Any day of the month
     * @param now The current date
     * @returns Whether it is over
     */
    static func isPastMonth(_ month: Date, now: Date = .now) -> Bool {
        monthStart(month) < monthStart(now)
    }

    /**
     * @method daysLeft
     * @description The days left in a month, today included: all of them for a future month, none for a past one
     *
     * @param month Any day of the month
     * @param now The current date
     * @returns How many days are left
     */
    static func daysLeft(in month: Date, now: Date = .now) -> Int {
        guard let range = calendar.range(of: .day, in: .month, for: month) else {
            return 0
        }
        let total = range.count
        if isSameMonth(month, now) {
            let today = calendar.component(.day, from: now)
            return max(0, total - today + 1)
        }
        return month < monthStart(now) ? 0 : total
    }

    /**
     * @method daysIn
     * @description How many days a month has
     *
     * @param month Any day of the month
     * @returns Its number of days
     */
    static func daysIn(_ month: Date) -> Int {
        calendar.range(of: .day, in: .month, for: month)?.count ?? 30
    }

    /**
     * @method dailySpent
     * @description What operations spent on each day of a month
     *
     * @param operations The operations, those of other months left out
     * @param month Any day of the month
     * @returns The euros spent, by day of the month
     */
    static func dailySpent(_ operations: [Operation], in month: Date) -> [Int: Double] {
        operations.filter { isSameMonth($0.date, month) }.reduce(into: [Int: Double]()) { days, operation in
            days[calendar.component(.day, from: operation.date), default: 0] += operation.euroAmount
        }
    }

    /**
     * @method summary
     * @description A month's main figures
     *
     * @param spent What the month spent, in euros
     * @param month Any day of the month
     * @param budget The month's budget
     * @param now The current date
     * @returns The figures
     */
    static func summary(spent: Double, month: Date, budget: MonthlyBudget, now: Date = .now) -> MonthSummary {
        MonthSummary(
            limit: budget.monthlyLimit,
            spent: spent,
            daysLeft: daysLeft(in: month, now: now),
            dayCount: calendar.range(of: .day, in: .month, for: month)?.count ?? 0
        )
    }

    /**
     * @method categorySpends
     * @description Every category against its limit in one month
     *
     * @param byCategory What the month spent per category id, in euros
     * @param categories The categories
     * @param budget The month's budget
     * @returns The categories' spending
     */
    static func categorySpends(byCategory: [String: Double], categories: [Category], budget: MonthlyBudget) -> [CategorySpend] {
        categories.map {
            CategorySpend(category: $0, spent: byCategory[$0.id] ?? 0, limit: budget.limit(for: $0.id))
        }
    }

    /**
     * @method allocatedLimits
     * @description The sum of the categories' limits
     *
     * @param categories The categories
     * @param budget The budget holding their limits
     * @returns The sum
     */
    static func allocatedLimits(categories: [Category], budget: MonthlyBudget) -> Double {
        categories.reduce(0) { $0 + budget.limit(for: $1.id) }
    }

    /**
     * @method toDispatch
     * @description What the monthly budget leaves once every limit is taken out
     *
     * @param categories The categories
     * @param budget The budget
     * @returns What is left, negative when the limits exceed it
     */
    static func toDispatch(categories: [Category], budget: MonthlyBudget) -> Double {
        budget.monthlyLimit - allocatedLimits(categories: categories, budget: budget)
    }

    /**
     * @method dayGroups
     * @description The operations grouped by day, latest day first
     *
     * @param operations The operations
     * @returns The days
     */
    static func dayGroups(_ operations: [Operation]) -> [DayGroup] {
        let grouped = Dictionary(grouping: operations) { calendar.startOfDay(for: $0.date) }
        return grouped
            .map { DayGroup(date: $0.key, operations: $0.value.sorted { $0.date > $1.date }) }
            .sorted { $0.date > $1.date }
    }
}
