# Cognify AI | Beyond the correct answer

**Pitch**

Cognify AI helps teachers turn a question into a class where students predict, experiment and explain. The teacher gets a next lesson grounded in the student's reasoning.

## Inspiration

Two students choose the faster rover. They both get the mark. One compared the slopes. The other picked the higher line. A conventional score hides the difference, and a teacher has to decide whether to move on.

We built a classroom around a different question. What small change would make those two students disagree?

## What it does

A teacher starts with a topic or teaching materials. Cognify offers model selection, classroom roles, voice options and interactive lesson settings. The teacher can open a saved lesson, play a scene, inspect the transcript, use a whiteboard, edit slide content and export the lesson for reuse.

In the demonstration, a teacher and two classmates consider a race. Pip is ahead at six seconds. Is Pip faster? A learner can start the rovers, swap the head start and watch how the gap changes. Both rovers reach 24 metres at twelve seconds. One second later Atlas has reached 26 metres and Pip has reached 25.

Next, a quiz removes the graph. Students must reason about rates of change using water tanks. Motion Lab adds a more detailed check. It captures a prediction, the stated reason, a second prediction and a calculation. A teacher can send the suggested goal back to the classroom without sending the student's answers.

## How we built it

The studio uses Next.js, React, TypeScript and PostgreSQL. The same course document connects slides, speech actions, an interactive HTML experiment and a quiz. The editor lets a teacher revise the material, while a classroom archive preserves the interactive content. The PowerPoint export includes placeholder slides for activities.

The rover experiment projects a three-dimensional track onto a canvas. Both motion models have constant speeds. Holding them fixed while moving the starting point is the critical design decision. It creates a counterexample that students can test.

## What was difficult

A report can overinterpret one unlucky answer. Motion Lab only highlights the height pattern when the stated rule and both predictions agree with it. The report gives a teacher evidence to discuss. It cannot diagnose a learner from a single attempt.

Getting one lesson to work across playback, editing and export also exposed problems in browser bundling and scene state. We tested with a saved five-scene course and inspected its PowerPoint and classroom archives.

## How we will evaluate learning

Randomly assign students to the lesson or an equal-time worked example. A day later, ask both groups to explain a different graph without hints. Score the correct choice, comparison over equal time intervals and rates in the right units. Compare the report's flags with independent teacher judgments and publish the denominators along with any differences.

The video is a scripted demonstration. No learning gains are claimed.

## AI use

AI tools assisted with implementation, troubleshooting, lesson content and video production. The video uses synthetic English narration and a prepared classroom. It shows the teacher's configuration and the resulting classroom experience. It does not benchmark live model generation. The Motion Lab calculations run locally.
