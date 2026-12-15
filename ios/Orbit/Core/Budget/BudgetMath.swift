import Foundation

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
 * @description The arithmetic of dates and operations: months, days, keys and groups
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
     * @method date
     * @description The date a key names, at midnight: a day as `YYYY-MM-DD`, or the first day of a month as `YYYY-MM`
     *
     * @param key The key
     * @returns The date, nil for a key that names none
     */
    static func date(ofKey key: String) -> Date? {
        let parts = key.split(separator: "-").compactMap { Int($0) }
        guard parts.count >= 2 else {
            return nil
        }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts.count > 2 ? parts[2] : 1))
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
