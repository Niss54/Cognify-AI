package com.niss.cognifyai.data

import androidx.annotation.DrawableRes
import com.niss.cognifyai.R

data class StudioDestination(
    val id: String,
    val title: String,
    val subtitle: String,
    val routePath: String,
    @param:DrawableRes val iconRes: Int,
    val isOfflineAsset: Boolean = false,
)

data class ConceptQuizQuestion(
    val id: String,
    val prompt: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String,
)

data class PillarItem(
    val number: String,
    val title: String,
    val description: String,
)

object CognifyDestinations {
    val studioRoutes = listOf(
        StudioDestination(
            id = "workspace",
            title = "Workspace",
            subtitle = "Your courses & chats",
            routePath = "/workspace",
            iconRes = R.drawable.ic_workspace,
        ),
        StudioDestination(
            id = "new_course",
            title = "New Course",
            subtitle = "Topic or PDF to class",
            routePath = "/workbench/new",
            iconRes = R.drawable.ic_add_box,
        ),
        StudioDestination(
            id = "pbl_v3",
            title = "PBL v3 Lab",
            subtitle = "Guided project studio",
            routePath = "/pbl-v3",
            iconRes = R.drawable.ic_school,
        ),
        StudioDestination(
            id = "sandbox",
            title = "Sandbox Lab",
            subtitle = "Code & live previews",
            routePath = "/sandbox-lab",
            iconRes = R.drawable.ic_code,
        ),
    )

    val offlineLabs = listOf(
        StudioDestination(
            id = "motion_lab",
            title = "Motion Lab",
            subtitle = "Offline · Predict, replay & transfer",
            routePath = UrlPolicy.MOTION_LAB_ASSET_URL,
            iconRes = R.drawable.ic_science,
            isOfflineAsset = true,
        ),
        StudioDestination(
            id = "rover_race",
            title = "Rover Race",
            subtitle = "Offline · Interactive speed simulation",
            routePath = UrlPolicy.ROVER_RACE_ASSET_URL,
            iconRes = R.drawable.ic_play,
            isOfflineAsset = true,
        ),
    )

    val quickTopics = listOf(
        "Fractions visually",
        "Photosynthesis",
        "Linear equations",
        "Newton's laws",
        "Python loops",
    )

    val pillars = listOf(
        PillarItem(
            number = "01",
            title = "Beyond the Right Answer",
            description = "Learners predict before revealing evidence, compare reasoning with AI classmates, and revise mental models.",
        ),
        PillarItem(
            number = "02",
            title = "AI for Constructive Learning",
            description = "Synthesizes interactive slides, simulations, PBL workspaces, and quizzes instead of static answers.",
        ),
        PillarItem(
            number = "03",
            title = "Equitable Access",
            description = "Runs across web and Android with offline-ready labs and multilingual classroom experiences.",
        ),
    )

    val conceptQuiz = listOf(
        ConceptQuizQuestion(
            id = "q1",
            prompt = "Atlas starts at 12 m moving at 2 m/s. Pip starts at 0 m moving at 1 m/s. Which quantity tells you who is moving faster?",
            options = listOf(
                "The height (position) of the line at t = 0 s",
                "The slope (change in metres per second)",
                "Whichever rover finishes on the right side first",
            ),
            correctIndex = 1,
            explanation = "Speed is rate of change — the slope of the position-time graph (m/s), not the starting height.",
        ),
        ConceptQuizQuestion(
            id = "q2",
            prompt = "Swap the head start so Pip starts at 12 m (1 m/s) and Atlas starts at 0 m (2 m/s). When do they cross?",
            options = listOf(
                "At t = 6 s",
                "At t = 12 s",
                "They never cross",
            ),
            correctIndex = 1,
            explanation = "At t = 12 s, Atlas is at 2 × 12 = 24 m and Pip is at 12 + 12 = 24 m.",
        ),
        ConceptQuizQuestion(
            id = "q3",
            prompt = "Tank A grows from 4 L to 16 L in 4 min. Tank B grows from 20 L to 24 L in 4 min. Which fills faster?",
            options = listOf(
                "Tank A (3 L/min)",
                "Tank B (1 L/min)",
                "Both fill at the same rate",
            ),
            correctIndex = 0,
            explanation = "Tank A gains 12 L in 4 min (3 L/min), while Tank B gains 4 L in 4 min (1 L/min).",
        ),
    )
}
