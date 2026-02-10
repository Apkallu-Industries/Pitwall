# Composing for the Telemetry Symphony

First, thank you for considering contributing! This project is more than just a tool; it's a composition, an orchestra of data and insight. Every new feature is a "movement," and every line of code is a note. This guide will help you find your instrument and play in harmony with the rest of the orchestra.

## The Philosophy
- **Architecture as Orchestration**: Our codebase is structured like an orchestra. Backend modules are sections (bass, woodwinds), hooks are the rhythm, and components are the melody. Each has a distinct voice and purpose.
- **Data as Narrative**: We don't just display data; we tell a story. Every feature should contribute to the narrative of the driver's journey—their style, their growth, their evolution.
- **Coaching as Mentorship**: The dashboard is a mentor. Its voice should be insightful, empathetic, and guide the driver toward growth, not just spit out numbers.
- **Modularity as Musicality**: Clean, decoupled modules (hooks, components, services) are like well-tuned instruments. They can be composed, rearranged, and played together to create beautiful, complex harmonies without dissonance.

## Proposing a New Movement (Feature)

Have an idea for a new feature, a new instrument, or a new harmony? Wonderful! Here's how to propose it:
1. **Check the Existing Score**: Look through the open issues to see if someone has already proposed a similar movement.
2. **Sketch Your Idea**: Open a new **Feature Request**. Use the template to describe your vision. Frame it as a "movement" and explain how it contributes to the overall symphony.
3. **Discuss the Composition**: Be prepared to discuss your idea with the conductor (maintainers). We'll work together to see how your movement fits into the broader suite and roadmap.

## Your First Performance (Making a Change)

Ready to write some music? Here's the process:
1. **Fork the repository** to your own GitHub account.
2. **Create a new branch** for your movement: `git checkout -b movement/your-feature-name`.
3. **Compose your code**. Follow the architectural principles and style guides below.
4. **Update the Chronicle**: If your change is significant, add an entry to `CHANGELOG.md` following the existing musical format.
5. **Submit a Pull Request**. Use the PR template to explain your composition. Link it to the original issue.

### Code Style (Musicality)
- **Harmony**: Follow the existing code style. We use TypeScript, React, and a modular hook-based architecture.
- **Rhythm**: Keep components and hooks focused on a single responsibility.
- **Dynamics**: Use comments to explain the *why* behind complex passages, not just the *what*.

### Commit Messages (Performance Notes)
We use a conventional style for commit messages. This helps keep the history clean and readable.
- `feat`: A new feature (a new movement).
- `fix`: A bug fix (tuning an instrument).
- `docs`: Documentation changes (updating the score).
- `style`: Code style changes (polishing the instruments).
- `refactor`: Code changes that neither fix a bug nor add a feature (rearranging the orchestra).
- `chore`: Build process or tooling changes.

Example: `feat(coaching): Add trigger for cold tire aggression`

---

Thank you for helping us compose this symphony. We can't wait to hear the music you create.