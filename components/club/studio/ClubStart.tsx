"use client";
import "@/app/styles/clubstudio.css";
import { useFormState, useFormStatus } from "react-dom";
import { startClub, type StartState } from "@/app/studio/club-actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn big block" type="submit" disabled={pending} aria-busy={pending || undefined}>
      {pending ? "Creating…" : "Create and open the dashboard"}
    </button>
  );
}

/** The start form: the party's name, date and time. What is missing comes back beside the field. */
export default function ClubStart({ date, time, price }: { date: string; time: string; price: string }) {
  const [state, action] = useFormState<StartState, FormData>(startClub, {});
  const bad = (f: StartState["field"]) => (state.field === f ? { "aria-invalid": true, "aria-describedby": "cstart-err" } : {});
  return (
    <form action={action} className="cstart-form" noValidate>
      <div className="field">
        <label htmlFor="cstart-title">What is the party called?</label>
        <input id="cstart-title" name="title" type="text" maxLength={80} placeholder="New Year's Eve at the Sharmas" autoComplete="off" {...bad("title")} />
        <p className="hint">Guests see it on the letter. You can change it later.</p>
      </div>
      <div className="cstart-when">
        <div className="field">
          <label htmlFor="cstart-date">Date</label>
          <input id="cstart-date" name="date" type="date" defaultValue={date} {...bad("date")} />
        </div>
        <div className="field">
          <label htmlFor="cstart-time">Starts at</label>
          <input id="cstart-time" name="time" type="time" defaultValue={time} step={300} {...bad("time")} />
        </div>
      </div>
      {state.error && <p id="cstart-err" className="err cstart-err" role="alert">{state.error}</p>}
      <Submit />
      <p className="note cstart-price">{price}</p>
    </form>
  );
}
