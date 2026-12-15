import Foundation

/**
 * @class OperationQuery
 * @description Which operations a page lists: the categories picked (any when none is), the first and last days, the
 * search, and the categories whose name matches it in the interface's language
 */
struct OperationQuery: Hashable {
    var categories: [String] /*!< The categories picked, none for every category */
    var from: String? /*!< The first day included, as `YYYY-MM-DD`, nil for no bound */
    var to: String? /*!< The last day included, as `YYYY-MM-DD`, nil for no bound */
    var query: String /*!< The search */
    var queryCategories: [String] /*!< The categories whose name matches the search */
}

/**
 * @class OperationPage
 * @description A page of operations, the latest first, with how many match in all
 */
struct OperationPage: Decodable {
    var operations: [Operation] /*!< The operations of the page */
    var total: Int /*!< How many operations match in all */
}

/**
 * @class Spending
 * @description Euros spent, in all and per category
 */
struct Spending: Decodable, Equatable {
    var spent: Double /*!< Euros spent */
    var byCategory: [String: Double] /*!< Euros spent per category id */
}

/**
 * @type StatisticsPeriod
 * @description The span the Statistics tab covers
 */
enum StatisticsPeriod: String, CaseIterable, Identifiable, Decodable {
    case month /*!< A month, day by day */
    case year /*!< A year, month by month */
    case all /*!< Everything since the first operation, month by month */

    var id: String { rawValue } /*!< Its identifier, the server's name for it */
}

/**
 * @class StatisticsFigures
 * @description What the Statistics tab shows for a period, worked out by the server: what it spent, in all and per
 * category, against the period before, its curve, its costliest operations, its habits and the twelve months up to it
 */
struct StatisticsFigures: Decodable, Equatable {
    var period: StatisticsPeriod /*!< The span covered */
    var from: String /*!< Its first day, as `YYYY-MM-DD` */
    var to: String /*!< The last day measured, today at the latest, as `YYYY-MM-DD` */
    var isUnderWay: Bool /*!< Whether the period goes on past today, so the period before is measured to the same day */
    var today: String /*!< The day the figures were worked out on, as `YYYY-MM-DD` */
    var dayCount: Int /*!< How many days are measured */
    var operationCount: Int /*!< How many operations */
    var spent: Double /*!< Euros spent */
    var byCategory: [String: Double] /*!< Euros spent per category id */
    var previous: Previous? /*!< The period before, nil for everything */
    var points: [Point] /*!< The evolution curve, the first step first */
    var largest: [LargestOperation] /*!< The costliest operations, the costliest first */
    var busiestDay: DayTotal? /*!< The day that spent the most, if any spent */
    var weekdays: [Weekday] /*!< What each weekday cost on average, Monday first, recurring operations left out */
    var online: Double /*!< Euros spent online, recurring operations left out */
    var inPerson: Double /*!< Euros spent in person, recurring operations left out */
    var months: [Month] /*!< The twelve months up to the last one measured, the oldest first */

    /**
     * @class Previous
     * @description What the period before spent, to the same day while the period is under way
     */
    struct Previous: Decodable, Equatable {
        var from: String /*!< Its first day, as `YYYY-MM-DD` */
        var to: String /*!< The last day measured, as `YYYY-MM-DD` */
        var spent: Double /*!< Euros spent */
        var operationCount: Int /*!< How many operations */
    }

    /**
     * @class Point
     * @description One step of the curve, a day or a month, against the same step of the period before
     */
    struct Point: Decodable, Equatable, Identifiable {
        var key: String /*!< The day as `YYYY-MM-DD`, or the month as `YYYY-MM` */
        var spent: Double? /*!< Euros spent in it, nil once past the last day measured */
        var total: Double? /*!< Euros spent from the start of the period to it, nil once past the last day measured */
        var previousTotal: Double? /*!< Euros the period before spent to the same step, nil without a period before */

        var id: String { key } /*!< Its place on the curve */
    }

    /**
     * @class LargestOperation
     * @description One of the costliest operations
     */
    struct LargestOperation: Decodable, Equatable, Identifiable {
        var id: String /*!< Its id */
        var name: String /*!< Its name */
        var day: String /*!< Its day, as `YYYY-MM-DD` */
        var categoryId: String /*!< Its category */
        var spent: Double /*!< Euros spent */
    }

    /**
     * @class DayTotal
     * @description What a day spent
     */
    struct DayTotal: Decodable, Equatable {
        var day: String /*!< The day, as `YYYY-MM-DD` */
        var spent: Double /*!< Euros spent */
    }

    /**
     * @class Weekday
     * @description What a weekday cost on average
     */
    struct Weekday: Decodable, Equatable, Identifiable {
        var weekday: Int /*!< The weekday, 0 for Sunday */
        var average: Double /*!< Euros spent on such a day, on average */

        var id: Int { weekday } /*!< Its identifier, the weekday */
    }

    /**
     * @class Month
     * @description What a month spent
     */
    struct Month: Decodable, Equatable, Identifiable {
        var month: String /*!< The month, as `YYYY-MM` */
        var isCurrent: Bool /*!< Whether it is the current month, still under way */
        var spent: Double /*!< Euros spent */

        var id: String { month } /*!< Its identifier, the month */
    }
}

/**
 * @class Suggestions
 * @description What the editors suggest: earlier names and cities matching what is typed, and the city of the latest
 * operation in person
 */
struct Suggestions: Decodable, Equatable {
    var names: [String] /*!< The names, the best first */
    var places: [PlaceReference] /*!< The cities, the best first */
    var latestPlace: PlaceReference? /*!< The city of the latest operation in person */
}
