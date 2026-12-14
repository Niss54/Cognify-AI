import CognifyCore
import SwiftUI

struct LabsView: View {
    let openStudio: (StudioDestination, String?) -> Void
    @State private var selectedAnswers: [String: Int] = [:]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("Offline Interactive Labs")
                    .font(.headline)
                    .foregroundStyle(CognifyTheme.textPrimary)

                VStack(spacing: 12) {
                    ForEach(CognifyDestinations.offlineLabs) { lab in
                        Button {
                            openStudio(lab, nil)
                        } label: {
                            HStack(spacing: 14) {
                                Image(systemName: lab.symbolName)
                                    .font(.title2)
                                    .foregroundStyle(.white)
                                    .frame(width: 48, height: 48)
                                    .background(CognifyTheme.purple, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(lab.title)
                                        .font(.headline)
                                        .foregroundStyle(CognifyTheme.textPrimary)
                                    Text(lab.subtitle)
                                        .font(.caption)
                                        .foregroundStyle(CognifyTheme.textSecondary)
                                }
                                Spacer()
                                Text("Launch")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(CognifyTheme.onPrimaryContainer)
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 6)
                                    .background(CognifyTheme.primaryContainer, in: Capsule())
                            }
                            .padding(14)
                            .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }

                HStack {
                    Text("Quick Concept Check")
                        .font(.headline)
                        .foregroundStyle(CognifyTheme.textPrimary)
                    Spacer()
                    if !selectedAnswers.isEmpty {
                        Button("Reset") {
                            selectedAnswers.removeAll()
                        }
                        .font(.caption.weight(.semibold))
                    }
                }

                VStack(spacing: 12) {
                    ForEach(CognifyDestinations.conceptQuiz) { question in
                        quizCard(question)
                    }
                }

                Text("ConstructEd 2026 Pillars")
                    .font(.headline)
                    .foregroundStyle(CognifyTheme.textPrimary)

                VStack(spacing: 10) {
                    ForEach(CognifyDestinations.pillars) { pillar in
                        HStack(alignment: .top, spacing: 12) {
                            Text(pillar.number)
                                .font(.caption.monospaced().bold())
                                .foregroundStyle(CognifyTheme.accent)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(CognifyTheme.primaryContainer, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
                            VStack(alignment: .leading, spacing: 3) {
                                Text(pillar.title)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(CognifyTheme.textPrimary)
                                Text(pillar.description)
                                    .font(.caption)
                                    .foregroundStyle(CognifyTheme.textSecondary)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(14)
                        .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
                        )
                    }
                }
            }
            .padding(16)
            .frame(maxWidth: 960, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(CognifyTheme.background)
    }

    private func quizCard(_ question: ConceptQuizQuestion) -> some View {
        let picked = selectedAnswers[question.id]
        return VStack(alignment: .leading, spacing: 10) {
            Text(question.prompt)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(CognifyTheme.textPrimary)

            ForEach(Array(question.options.enumerated()), id: \.offset) { index, option in
                let isSelected = picked == index
                let isCorrect = index == question.correctIndex
                Button {
                    selectedAnswers[question.id] = index
                } label: {
                    HStack(spacing: 10) {
                        Image(systemName: optionSymbol(picked: picked, isSelected: isSelected, isCorrect: isCorrect))
                            .foregroundStyle(optionColor(picked: picked, isSelected: isSelected, isCorrect: isCorrect))
                        Text(option)
                            .font(.subheadline)
                            .foregroundStyle(CognifyTheme.textPrimary)
                            .multilineTextAlignment(.leading)
                        Spacer()
                    }
                    .padding(10)
                    .background(
                        isSelected
                            ? (isCorrect ? CognifyTheme.statusOnline.opacity(0.12) : CognifyTheme.statusOffline.opacity(0.12))
                            : CognifyTheme.surfaceVariant.opacity(0.6),
                        in: RoundedRectangle(cornerRadius: 10, style: .continuous)
                    )
                }
                .buttonStyle(.plain)
            }

            if picked != nil {
                Text(question.explanation)
                    .font(.caption)
                    .foregroundStyle(CognifyTheme.textSecondary)
                    .padding(.top, 2)
            }
        }
        .padding(14)
        .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
        )
    }

    private func optionSymbol(picked: Int?, isSelected: Bool, isCorrect: Bool) -> String {
        guard picked != nil else { return "circle" }
        if isCorrect { return "checkmark.circle.fill" }
        if isSelected { return "xmark.circle.fill" }
        return "circle"
    }

    private func optionColor(picked: Int?, isSelected: Bool, isCorrect: Bool) -> Color {
        guard picked != nil else { return CognifyTheme.textSecondary }
        if isCorrect { return CognifyTheme.statusOnline }
        if isSelected { return CognifyTheme.statusOffline }
        return CognifyTheme.textSecondary.opacity(0.5)
    }
}
