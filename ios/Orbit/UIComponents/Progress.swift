import SwiftUI

/**
 * @class TrackBar
 * @description A thin progress bar, for a category against its limit
 */
struct TrackBar: View {
    var progress: Double /*!< How full it is, between 0 and 1 */
    var color: Color /*!< The filled part's colour */
    var height: CGFloat = Theme.trackHeight /*!< Its thickness */

    /**
     * @method body
     * @description The bar
     */
    var body: some View {
        GeometryReader { geometry in
            ZStack(alignment: .leading) {
                RoundedRectangle(cornerRadius: Theme.trackRadius, style: .continuous)
                    .fill(Theme.neutral900)
                RoundedRectangle(cornerRadius: Theme.trackRadius, style: .continuous)
                    .fill(color)
                    .frame(width: max(0, min(1, progress)) * geometry.size.width)
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}
