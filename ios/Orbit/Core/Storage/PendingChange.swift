import Foundation

/**
 * @type PendingChange
 * @description A change to the operations made on the device and not yet stored on the server. The changes wait in the
 * order they were made, kept on the device, until the server takes them
 */
enum PendingChange: Codable, Equatable {
    case save(Operation, previous: Operation?) /*!< Logs an operation or changes it, with how it read before, none when it was logged on the device */
    case delete(Operation) /*!< Moves an operation to the trash, as it read */
    case deleteEvery /*!< Moves every operation to the trash, as a reset does */

    /**
     * @method write
     * @description The write that stores it on the server. A save is sent as a creation, which the server turns into a
     * change when it already holds the operation
     */
    var write: BudgetWrite {
        switch self {
        case .save(let operation, _): return .createOperation(operation)
        case .delete(let operation): return .deleteOperation(id: operation.id)
        case .deleteEvery: return .deleteEveryOperation
        }
    }
}

/**
 * @class PendingOperations
 * @description What the changes still waiting add up to, for showing them with the server's operations and its figures
 */
struct PendingOperations: Equatable {
    /**
     * @class Entry
     * @description One operation changed on the device: as the server holds it, and as it now reads
     */
    struct Entry: Equatable {
        var original: Operation? /*!< As the server holds it, none when it was logged on the device */
        var current: Operation? /*!< As it now reads, none once deleted */
    }

    var entries: [String: Entry] = [:] /*!< Each operation changed, by id */
    var deletesEvery = false /*!< Whether every operation the server holds is deleted */

    /**
     * @method folding
     * @description Adds up the changes waiting, oldest first
     *
     * @param changes The changes
     * @returns What they add up to
     */
    static func folding(_ changes: [PendingChange]) -> PendingOperations {
        var result = PendingOperations()

        for change in changes {
            switch change {
            case .save(let operation, let previous):
                result.entries[operation.id, default: Entry(original: previous, current: nil)].current = operation
            case .delete(let operation):
                result.entries[operation.id, default: Entry(original: operation, current: nil)].current = nil
            case .deleteEvery:
                result.entries = [:]
                result.deletesEvery = true
            }
        }

        return result
    }

    /**
     * @method saved
     * @description The operations logged or changed, as they now read, the latest first
     */
    var saved: [Operation] {
        entries.values.compactMap(\.current).sorted { $0.date > $1.date }
    }

    /**
     * @method hides
     * @description Whether an operation the server sent is replaced or deleted by a change still waiting
     *
     * @param id Its id
     * @returns Whether it is
     */
    func hides(_ id: String) -> Bool {
        deletesEvery || entries[id] != nil
    }

    /**
     * @method signedOperations
     * @description The operations the changes waiting move within some days and categories, which the server's figures
     * don't count yet: each operation as it now reads, to add, and as the server holds it, to take off
     *
     * @param from The first day, as `YYYY-MM-DD`
     * @param to The last day, as `YYYY-MM-DD`
     * @param categories The categories counted, none for every category
     * @returns Each operation with 1 to add it or -1 to take it off
     */
    private func signedOperations(from: String, to: String, categories: [String]) -> [(operation: Operation, sign: Double)] {
        entries.values.flatMap { entry in
            [(entry.current, 1.0), (entry.original, -1.0)].compactMap { operation, sign -> (operation: Operation, sign: Double)? in
                guard let operation, operation.day >= from, operation.day <= to, categories.isEmpty || categories.contains(operation.categoryId) else {
                    return nil
                }
                return (operation, sign)
            }
        }
    }

    /**
     * @method spendingChange
     * @description How the changes waiting move what some days spent, in all and per category, which the server's
     * figures don't count yet
     *
     * @param from The first day, as `YYYY-MM-DD`
     * @param to The last day, as `YYYY-MM-DD`
     * @param categories The categories counted, none for every category
     * @returns The euros spent more, in all and per category, negative when less was spent
     */
    func spendingChange(from: String, to: String, categories: [String] = []) -> Spending {
        signedOperations(from: from, to: to, categories: categories).reduce(into: Spending(spent: 0, byCategory: [:])) { change, entry in
            change.spent += entry.sign * entry.operation.euroAmount
            change.byCategory[entry.operation.categoryId, default: 0] += entry.sign * entry.operation.euroAmount
        }
    }

    /**
     * @method dailyChange
     * @description How the changes waiting move what each of some days spent, which the server's figures don't count yet
     *
     * @param from The first day, as `YYYY-MM-DD`
     * @param to The last day, as `YYYY-MM-DD`
     * @param categories The categories counted, none for every category
     * @returns The euros each day spent more, by day as `YYYY-MM-DD`, negative when it spent less
     */
    func dailyChange(from: String, to: String, categories: [String] = []) -> [String: Double] {
        signedOperations(from: from, to: to, categories: categories).reduce(into: [String: Double]()) { change, entry in
            change[entry.operation.day, default: 0] += entry.sign * entry.operation.euroAmount
        }
    }
}
