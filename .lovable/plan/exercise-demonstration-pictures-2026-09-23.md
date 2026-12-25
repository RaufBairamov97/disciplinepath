# Exercise demonstration pictures

## What will change

- Add a cohesive set of grayscale exercise-form images matching DP’s dark visual style.
- Show a demonstration picture beside every exercise on the Train page, with a safe fallback for uncommon movements.
- Add a concise form cue under each exercise so the picture and instruction work together.
- Keep the exercise list compact on phones and easy to scan on larger screens.

## Technical details

- Store generated images with the app and map each exercise name to its closest movement demonstration.
- Create a small reusable exercise demonstration component rather than duplicating display logic.
- Preserve the existing personalized plan, medical substitutions, timers, notes, and completion controls.
- Verify the Train page at desktop and mobile widths, then confirm the project remains error-free.
