import Foundation

public enum ThemeMode: String, CaseIterable, Identifiable, Sendable {
    case system
    case light
    case dark

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .system: return "System"
        case .light: return "Light"
        case .dark: return "Dark"
        }
    }
}

public struct StudioDestination: Identifiable, Hashable, Sendable {
    public let id: String
    public let title: String
    public let subtitle: String
    public let routePath: String
    public let symbolName: String
    public let isOfflineAsset: Bool

    public init(
        id: String,
        title: String,
        subtitle: String,
        routePath: String,
        symbolName: String,
        isOfflineAsset: Bool = false
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.routePath = routePath
        self.symbolName = symbolName
        self.isOfflineAsset = isOfflineAsset
    }
}

public struct ConceptQuizQuestion: Identifiable, Equatable, Sendable {
    public let id: String
    public let prompt: String
    public let options: [String]
    public let correctIndex: Int
    public let explanation: String

    public init(id: String, prompt: String, options: [String], correctIndex: Int, explanation: String) {
        self.id = id
        self.prompt = prompt
        self.options = options
        self.correctIndex = correctIndex
        self.explanation = explanation
    }
}

public struct PillarItem: Identifiable, Equatable, Sendable {
    public var id: String { number }
    public let number: String
    public let title: String
    public let description: String

    public init(number: String, title: String, description: String) {
        self.number = number
        self.title = title
        self.description = description
    }
}

public enum CognifyDestinations {
    public static let studioRoutes: [StudioDestination] = [
        StudioDestination(
            id: "workspace",
            title: "Workspace",
            subtitle: "Your courses & chats",
            routePath: "/workspace",
            symbolName: "rectangle.stack.fill"
        ),
        StudioDestination(
            id: "new_course",
            title: "New Course",
            subtitle: "Topic or PDF to class",
            routePath: "/workbench/new",
            symbolName: "plus.square.fill"
        ),
        StudioDestination(
            id: "pbl_v3",
            title: "PBL v3 Lab",
            subtitle: "Guided project studio",
            routePath: "/pbl-v3",
            symbolName: "graduationcap.fill"
        ),
        StudioDestination(
            id: "sandbox",
            title: "Sandbox Lab",
            subtitle: "Code & live previews",
            routePath: "/sandbox-lab",
            symbolName: "chevron.left.forwardslash.chevron.right"
        ),
    ]

    public static let offlineLabs: [StudioDestination] = [
        StudioDestination(
            id: "motion_lab",
            title: "Motion Lab",
            subtitle: "Offline · Predict, replay & transfer",
            routePath: "OfflineLabs/motion-lab/index.html",
            symbolName: "flask.fill",
            isOfflineAsset: true
        ),
        StudioDestination(
            id: "rover_race",
            title: "Rover Race",
            subtitle: "Offline · Interactive speed simulation",
            routePath: "OfflineLabs/rover-race/index.html",
            symbolName: "play.circle.fill",
            isOfflineAsset: true
        ),
    ]

    public static let quickTopics: [String] = [
        "Fractions visually",
        "Photosynthesis",
        "Linear equations",
        "Newton's laws",
        "Python loops",
    ]

    public static let pillars: [PillarItem] = [
        PillarItem(
            number: "01",
            title: "Beyond the Right Answer",
            description: "Learners predict before revealing evidence, compare reasoning with AI classmates, and revise mental models."
        ),
        PillarItem(
            number: "02",
            title: "AI for Constructive Learning",
            description: "Synthesizes interactive slides, simulations, PBL workspaces, and quizzes instead of static answers."
        ),
        PillarItem(
            number: "03",
            title: "Equitable Access",
            description: "Runs across web, iPhone, iPad, MacBook, and Android with offline-ready labs and multilingual classrooms."
        ),
    ]

    public static let conceptQuiz: [ConceptQuizQuestion] = [
        ConceptQuizQuestion(
            id: "q1",
            prompt: "Atlas starts at 12 m moving at 2 m/s. Pip starts at 0 m moving at 1 m/s. Which quantity tells you who is moving faster?",
            options: [
                "The height (position) of the line at t = 0 s",
                "The slope (change in metres per second)",
                "Whichever rover finishes on the right side first",
            ],
            correctIndex: 1,
            explanation: "Speed is rate of change — the slope of the position-time graph (m/s), not the starting height."
        ),
        ConceptQuizQuestion(
            id: "q2",
            prompt: "Swap the head start so Pip starts at 12 m (1 m/s) and Atlas starts at 0 m (2 m/s). When do they cross?",
            options: [
                "At t = 6 s",
                "At t = 12 s",
                "They never cross",
            ],
            correctIndex: 1,
            explanation: "At t = 12 s, Atlas is at 2 × 12 = 24 m and Pip is at 12 + 12 = 24 m."
        ),
        ConceptQuizQuestion(
            id: "q3",
            prompt: "Tank A grows from 4 L to 16 L in 4 min. Tank B grows from 20 L to 24 L in 4 min. Which fills faster?",
            options: [
                "Tank A (3 L/min)",
                "Tank B (1 L/min)",
                "Both fill at the same rate",
            ],
            correctIndex: 0,
            explanation: "Tank A gains 12 L in 4 min (3 L/min), while Tank B gains 4 L in 4 min (1 L/min)."
        ),
    ]
}
