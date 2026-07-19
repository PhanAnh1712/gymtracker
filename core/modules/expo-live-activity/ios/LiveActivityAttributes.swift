import ActivityKit
import Foundation

struct LiveActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var setInfo: String
        var restEndTime: Date
    }

    var exerciseName: String
}
