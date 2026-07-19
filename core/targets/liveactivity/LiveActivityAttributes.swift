import ActivityKit
import Foundation

struct LiveActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        // Dynamic data that can change during the activity
        var setInfo: String
        var restEndTime: Date
    }

    // Static data that doesn't change during the activity
    var exerciseName: String
}
