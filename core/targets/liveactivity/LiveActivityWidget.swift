import ActivityKit
import WidgetKit
import SwiftUI

struct LiveActivityWidgetView: View {
    let context: ActivityViewContext<LiveActivityAttributes>
    
    var body: some View {
        HStack(spacing: 12) {
            // Left Column: Dumbbell icon with golden background
            VStack {
                Image(systemName: "dumbbell.fill")
                    .font(.system(size: 20))
                    .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255)) // Gold
                    .frame(width: 44, height: 44)
                    .background(Color.white.opacity(0.08))
                    .clipShape(Circle())
            }
            .padding(.leading, 8)
            
            // Middle Column: Exercise and Set Information
            VStack(alignment: .leading, spacing: 3) {
                Text(context.attributes.exerciseName)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                
                Text(context.state.setInfo)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.white.opacity(0.6))
                    .lineLimit(1)
            }
            
            Spacer()
            
            // Right Column: Countdown Timer
            VStack(alignment: .trailing, spacing: 2) {
                Text(context.state.restEndTime, style: .timer)
                    .font(.system(size: 26, weight: .black, design: .monospaced))
                    .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255)) // Gold
                    .multilineTextAlignment(.trailing)
                
                Text(NSLocalizedString("RESTING", comment: "Resting text"))
                    .font(.system(size: 9, weight: .black))
                    .foregroundColor(Color(red: 0/255, green: 245/255, blue: 212/255)) // Teal/Cyan
                    .tracking(1.2)
            }
            .padding(.trailing, 10)
        }
        .padding(.vertical, 10)
        .background(Color(red: 11/255, green: 11/255, blue: 12/255)) // App deep dark background
    }
}

struct LiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LiveActivityAttributes.self) { context in
            // Lock Screen Banner UI
            LiveActivityWidgetView(context: context)
        } dynamicIsland: { context in
            // Dynamic Island UI (Required for compilation, kept clean and minimal)
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 4) {
                        Image(systemName: "dumbbell.fill")
                            .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255))
                        Text(context.attributes.exerciseName)
                            .font(.system(size: 13, weight: .bold))
                            .foregroundColor(.white)
                            .lineLimit(1)
                    }
                    .padding(.leading, 8)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.state.restEndTime, style: .timer)
                        .font(.system(size: 16, weight: .bold, design: .monospaced))
                        .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255))
                        .padding(.trailing, 8)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.setInfo)
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.6))
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill")
                    .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255))
            } compactTrailing: {
                Text(context.state.restEndTime, style: .timer)
                    .font(.system(size: 13, weight: .bold, design: .monospaced))
                    .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255))
            } minimal: {
                Image(systemName: "hourglass")
                    .foregroundColor(Color(red: 212/255, green: 175/255, blue: 55/255))
            }
        }
    }
}
