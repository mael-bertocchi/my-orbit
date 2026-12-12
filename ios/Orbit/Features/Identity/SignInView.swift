import AuthenticationServices
import SwiftUI

/**
 * @class SignInView
 * @description The sign-in screen: the sun with what the budget keeps track of turning around it, and nothing else to
 * read. Touching the sun opens the portal in a secure sheet, where the passkey lives; the sun shows the sign-in under way
 * and shakes when it fails, the reason written below it
 */
struct SignInView: View {
    @Environment(ApplicationSession.self) private var session /*!< The session to open */
    @Environment(Preferences.self) private var preferences /*!< The device's settings, for the haptics */
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession /*!< Opens the portal's connect page in a browser sheet */

    @State private var isSigningIn = false /*!< Whether a sign-in is under way */
    @State private var errorMessage: String? /*!< Why the last sign-in failed, if it did */
    @State private var failures = 0 /*!< How many sign-ins failed, each new one shaking the sun */

    /**
     * @method body
     * @description The screen
     */
    var body: some View {
        ZStack {
            AmbientBackground()

            GeometryReader { proxy in
                ScrollView {
                    VStack(spacing: 0) {
                        OrbitHero(label: "Sign in", isWorking: isSigningIn, failures: failures, action: signIn)
                        status
                    }
                    .padding(.horizontal, Theme.screenPadding)
                    .padding(.vertical, 32)
                    .frame(maxWidth: .infinity, minHeight: proxy.size.height)
                }
                .scrollIndicators(.hidden)
                .scrollBounceBehavior(.basedOnSize)
            }
        }
    }

    /**
     * @method status
     * @description Why the last attempt failed, once it is over, in a line kept even while empty so the sun never moves
     */
    private var status: some View {
        Text(errorMessage ?? " ")
            .font(Theme.font(13))
            .foregroundStyle(Theme.negative)
            .multilineTextAlignment(.center)
            .padding(.top, 14)
            .opacity(!isSigningIn && errorMessage != nil ? 1 : 0)
            .accessibilityHidden(errorMessage == nil)
    }

    /**
     * @method signIn
     * @description Opens the portal's connect page in an ephemeral browser sheet and trades the one-time code it hands
     * back for a session. Dismissing the sheet is not an error
     */
    private func signIn() {
        guard !isSigningIn else {
            return
        }
        preferences.tap()
        isSigningIn = true
        withAnimation { errorMessage = nil }

        let connection = PortalConnection()

        Task {
            defer { isSigningIn = false }

            do {
                let callback = try await webAuthenticationSession.authenticate(
                    using: connection.url(portal: ApplicationSession.portalURL),
                    callback: .customScheme(PortalConnection.callbackScheme),
                    preferredBrowserSession: .ephemeral,
                    additionalHeaderFields: [:]
                )
                try await session.signIn(code: connection.code(from: callback), verifier: connection.verifier)
                preferences.success()
            } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
                return
            } catch let error as APIError {
                fail(error.userMessage)
            } catch {
                fail(String(appLocalized: "The sign-in didn't go through. Try again."))
            }
        }
    }

    /**
     * @method fail
     * @description Says why the sign-in failed, shaking the sun with the warning pattern
     *
     * @param message Why it failed
     */
    private func fail(_ message: String) {
        preferences.warning()
        failures += 1
        withAnimation { errorMessage = message }
    }
}
