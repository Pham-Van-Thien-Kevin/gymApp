"use client";
// Client Component: een oefening uit de bibliotheek toevoegen aan je training, of
// een nieuwe aanmaken als ze er niet tussen staat.
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { groupByCategory } from "@/lib/exercises";
import { EXERCISE_CATEGORIES, type Exercise } from "@/lib/types";
import { createExercise } from "./actions";

export function AddExercise({
  library,
  onAdd,
  onCreated,
}: {
  library: Exercise[];
  onAdd: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise) => void;
}) {
  const [selected, setSelected] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Andere");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const byCategory = groupByCategory(library);

  return (
    <section className="mt-6 rounded-xl bg-card p-4" aria-labelledby="add-exercise-title">
      <h2 id="add-exercise-title" className="mb-3 font-semibold">
        Oefening toevoegen
      </h2>
      <div className="flex gap-2">
        <label htmlFor="add-exercise" className="sr-only">
          Kies een oefening
        </label>
        <select id="add-exercise" className="field flex-1" value={selected} onChange={(event) => setSelected(event.target.value)}>
          <option value="">Kies een oefening…</option>
          {byCategory.map((group) => (
            <optgroup key={group.category} label={group.category}>
              {group.items.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Button
          disabled={!selected}
          onClick={() => {
            const exercise = library.find((e) => e.id === selected);
            if (exercise) onAdd(exercise);
            setSelected("");
          }}
        >
          Toevoegen
        </Button>
      </div>

      {creating ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <label htmlFor="new-exercise-name" className="sr-only">
            Naam nieuwe oefening
          </label>
          <input
            id="new-exercise-name"
            className="field"
            placeholder="Naam nieuwe oefening"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
          <label htmlFor="new-exercise-category" className="sr-only">
            Categorie
          </label>
          <select id="new-exercise-category" className="field" value={newCategory} onChange={(event) => setNewCategory(event.target.value)}>
            {EXERCISE_CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <Button
            disabled={isPending || !newName.trim()}
            onClick={() =>
              startTransition(async () => {
                const result = await createExercise(newName, newCategory);
                if (result.error || !result.exercise) {
                  setMessage(result.error ?? "Aanmaken mislukt.");
                  return;
                }
                onCreated(result.exercise);
                onAdd(result.exercise);
                setNewName("");
                setCreating(false);
                setMessage(null);
              })
            }
          >
            Aanmaken
          </Button>
          {message && (
            <p role="alert" className="text-sm font-semibold sm:col-span-3">
              ✕ {message}
            </p>
          )}
        </div>
      ) : (
        <button type="button" onClick={() => setCreating(true)} className="mt-1 min-h-11 text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
          Staat je oefening er niet tussen?
        </button>
      )}
    </section>
  );
}
