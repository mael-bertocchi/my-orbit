import SwiftUI

/**
 * @type AppTab
 * @description The app's tabs
 */
enum AppTab: String, CaseIterable, Identifiable {
    case statistics /*!< The statistics of a month, a year or everything */
    case history /*!< The operations, day by day */
    case settings /*!< The settings */

    var id: String { rawValue } /*!< Its identifier, for the tab view */
}

/**
 * @class RootView
 * @description The app's root: a spinner while the session starts, the sign-in screen, or the tabs
 */
struct RootView: View {
    @Environment(LocalStore.self) private var store /*!< The budget */
    @Environment(ApplicationSession.self) private var session /*!< The session with the server */

    /**
     * @method body
     * @description The screen the session calls for
     */
    var body: some View {
        Group {
            switch session.identityState {
            case .loading:
                ZStack {
                    AmbientBackground()
                    ProgressView()
                        .tint(Theme.accent)
                }
            case .signedOut:
                SignInView()
            case .signedIn:
                MainShell()
            }
        }
        .task {
            #if DEBUG
            if CommandLine.arguments.contains("-demo-empty") {
                DebugSeed.enterDemoEmpty(store: store)
                session.enterDemo(operations: [])
                return
            }
            if CommandLine.arguments.contains("-demo") {
                session.enterDemo(operations: DebugSeed.enterDemo(store: store))
                return
            }
            #endif
            await session.bootstrap()
        }
    }
}

/**
 * @class MainShell
 * @description The tabs, with the operation sheet they share; it follows the time zone and reconciles whenever the app
 * becomes active
 */
struct MainShell: View {
    @Environment(LocalStore.self) private var store /*!< The budget */
    @Environment(Preferences.self) private var preferences /*!< The device's settings, for the language */
    @Environment(ApplicationSession.self) private var session /*!< The session with the server */
    @Environment(\.scenePhase) private var scenePhase /*!< Whether the app is active */

    @State private var selection: AppTab = .statistics /*!< The tab shown */
    @State private var editorRoute: OperationEditorRoute? /*!< What the operation sheet is open on, none while closed */
    @State private var historyFilter: HistoryFilter = .all /*!< The Operations filter, which the Statistics tab sets when a category is opened */
    @State private var historyDateRange: DayRange? /*!< The Operations date filter, which the Statistics tab sets to the period a category is opened from */
    @State private var timeZone = TimeZone.current.identifier /*!< The time zone the dates are read in */

    /**
     * @method body
     * @description The tab bar
     */
    var body: some View {
        TabView(selection: $selection) {
            Tab("Statistics", systemImage: "chart.pie", value: AppTab.statistics) {
                StatisticsView(
                    onOpenCategory: openCategoryInHistory,
                    onNewOperation: { editorRoute = .new }
                )
                .screenBackground()
            }
            Tab("Operations", systemImage: "list.bullet", value: AppTab.history) {
                HistoryView(
                    filter: $historyFilter,
                    dateRange: $historyDateRange,
                    onSelect: { editorRoute = .edit($0) },
                    onNewOperation: { editorRoute = .new }
                )
                .screenBackground()
            }
            Tab("Settings", systemImage: "gearshape", value: AppTab.settings) {
                SettingsView()
                    .screenBackground()
            }
        }
        .id([preferences.language.rawValue, timeZone])
        .tabBarMinimizeBehavior(.onScrollDown)
        .sheet(item: $editorRoute) { route in
            OperationEditorSheet(route: route)
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in
            followTimeZone()
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                followTimeZone()
                session.applicationBecameActive()
            }
        }
        .onAppear {
            #if DEBUG
            if let tab = UserDefaults.standard.string(forKey: "tab"),
               let target = AppTab(rawValue: tab) {
                selection = target
            }
            if UserDefaults.standard.string(forKey: "open") == "add" {
                editorRoute = .new
            }
            #endif
        }
    }

    /**
     * @method followTimeZone
     * @description Reads the dates in the time zone the phone is in now
     */
    private func followTimeZone() {
        NSTimeZone.resetSystemTimeZone()
        timeZone = TimeZone.current.identifier
    }

    /**
     * @method openCategoryInHistory
     * @description Shows a category's operations over some days in the Operations tab, so a category opened from a
     * period lists that period's operations
     *
     * @param categoryId The category
     * @param range The days of the period it was opened from
     */
    private func openCategoryInHistory(_ categoryId: String, range: DayRange) {
        historyFilter = .category(categoryId)
        historyDateRange = range
        withAnimation(.spring(response: 0.32, dampingFraction: 0.82)) {
            selection = .history
        }
    }
}
