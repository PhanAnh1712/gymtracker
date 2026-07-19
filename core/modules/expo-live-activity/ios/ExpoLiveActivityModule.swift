import ExpoModulesCore
import ActivityKit
import Foundation

public class ExpoLiveActivityModule: Module {
  private var activeActivity: Any? = nil

  public func definition() -> ModuleDefinition {
    Name("ExpoLiveActivityModule")

    Function("startActivity") { (exerciseName: String, setInfo: String, durationSeconds: Double) in
      guard #available(iOS 16.1, *) else { return }
      
      self.endActivityInternal()
      
      let attributes = LiveActivityAttributes(exerciseName: exerciseName)
      let restEndTime = Date().addingTimeInterval(durationSeconds)
      let state = LiveActivityAttributes.ContentState(setInfo: setInfo, restEndTime: restEndTime)
      
      do {
        let activity = try Activity<LiveActivityAttributes>.request(
          attributes: attributes,
          content: ActivityContent(state: state, staleDate: nil),
          pushType: nil
        )
        self.activeActivity = activity
        print("Successfully started Live Activity: \(activity.id)")
      } catch {
        print("Failed to start Live Activity: \(error.localizedDescription)")
      }
    }

    Function("endActivity") {
      self.endActivityInternal()
    }
  }

  private func endActivityInternal() {
    guard #available(iOS 16.1, *) else { return }
    
    if let activity = self.activeActivity as? Activity<LiveActivityAttributes> {
      Task {
        await activity.end(nil, dismissalPolicy: .immediate)
        self.activeActivity = nil
        print("Ended Live Activity: \(activity.id)")
      }
    }
  }
}
