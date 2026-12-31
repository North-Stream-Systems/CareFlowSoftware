"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/Button";
import { OWNERS, type Task } from "@/lib/plan/types";
import { Dialog } from "./Dialog";
import { field } from "./styles";

type Props = {
  task: Partial<Task>;
  sections: string[];
  onSave: (values: Record<string, FormDataEntryValue>) => Promise<boolean>;
  onDelete: (task: Task) => void;
  onClose: () => void;
};

export function TaskForm({ task, sections, onSave, onDelete, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = "mt-4 block text-sm font-medium";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFailed(false);
    const saved = await onSave(Object.fromEntries(new FormData(event.currentTarget)));
    if (!saved) {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Dialog title={task.id ? "Edit task" : "Add task"} onClose={onClose}>
      <form onSubmit={submit}>
        <label className={label}>
          Task
          <input name="title" required maxLength={200} defaultValue={task.title} autoFocus className={field} />
        </label>
        <label className={label}>
          Notes
          <textarea
            name="notes"
            maxLength={2000}
            rows={3}
            defaultValue={task.notes}
            className="mt-1 block w-full rounded-lg border border-navy-200 p-3 text-base"
          />
        </label>
        <label className={label}>
          Heading (pick one or type a new one)
          <input name="section" list="plan-sections" required maxLength={60} defaultValue={task.section} className={field} />
        </label>
        <datalist id="plan-sections">
          {sections.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <label className={label}>
            Owner
            <input name="owner" list="plan-owners" maxLength={60} defaultValue={task.owner} className={field} />
          </label>
          <label className={label}>
            Due
            <input name="due" type="date" defaultValue={task.due} className={field} />
          </label>
          <label className={label}>
            Status
            <select name="status" defaultValue={task.status ?? "todo"} className={field}>
              <option value="todo">To do</option>
              <option value="doing">In progress</option>
              <option value="done">Done</option>
            </select>
          </label>
        </div>
        <datalist id="plan-owners">
          {OWNERS.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
        {failed && (
          <p role="alert" className="mt-4 text-red-700">
            That was not saved. Your text is still here, so try again.
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>
            Save
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {task.id && (
            <Button type="button" variant="ghost" className="ml-auto !text-red-700" onClick={() => onDelete(task as Task)}>
              Delete
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
