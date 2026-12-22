import { ruleTester } from "../rule-tester.ts";
import { renderAdjustedState } from "./render-adjusted-state.ts";

/** A component that reads `on` and holds one `useState` cell, with `body` after it. */
function component(body: string): string {
  return `import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
export function Part({ on }) {
  const [armed, setArmed] = useState(false);
  ${body}
}`;
}

const MIXED = [{ messageId: "mixed", data: { setter: "setArmed" } }];

ruleTester.run("render-adjusted-state", renderAdjustedState, {
  valid: [
    // Set only during render, directly or through a function that only the render calls.
    component("if (on && armed) setArmed(false); return null;"),
    component("const disarm = () => setArmed(false); if (on && armed) disarm(); return null;"),
    // Set only outside render.
    component("useEffect(() => setArmed(on), [on]); return <button onClick={() => setArmed(true)} />;"),
    component("return <button onClick={setArmed} />;"),
    component("const disarm = useCallback(() => setArmed(false), []); return <button onClick={disarm} />;"),
    // A dependency list and a type name the setter without running it.
    component(
      "const disarm = useCallback(() => setArmed(false), [setArmed]); type Set = typeof setArmed; if (on) disarm(); useMemo(() => on, [on, disarm]); return null;"
    ),
    // The hook the rule asks for.
    component("if (on) setArmed(false); return () => setArmed(true);").replace(
      "= useState",
      "= useRenderAdjustedState"
    ),
    // A shadowing binding is another function.
    component("if (on) setArmed(false); return items.map((setArmed) => () => setArmed(true));"),
    // Known gap: only the caller, in another file, knows that it calls `revise` during render.
    "import { useState } from 'react'; export function useHandoff() { const [options, setOptions] = useState([]); return { options, revise: (next) => setOptions(next) }; }",
  ],
  invalid: [
    {
      // ConfirmButton before this rule.
      code: component(
        "if (on && armed) setArmed(false); const press = () => { setArmed(true); }; return <button onClick={press} />;"
      ),
      errors: MIXED,
    },
    {
      code: component("if (on) setArmed(false); useEffect(() => { setArmed(true); }, []); return null;"),
      errors: MIXED,
    },
    {
      // Command's `startSession`, which its render and its dialog's close both call.
      code: component(
        "const start = () => { setArmed(true); }; if (on) { start(); } return <dialog onClose={() => { start(); }} />;"
      ),
      errors: MIXED,
    },
    {
      // Through one local function to another, in declaration and `useCallback` form.
      code: component(
        "const set = useCallback((next) => setArmed(next), []); function disarm() { set(false); } if (on) disarm(); return <button onClick={() => set(true)} />;"
      ),
      errors: MIXED,
    },
    {
      code: component("(() => { if (on) setArmed(false); })(); return () => setArmed(true);"),
      errors: MIXED,
    },
    {
      // A setter or a function passed as a value may run at any time.
      code: component("if (on) setArmed(false); return <button ref={setArmed} />;"),
      errors: MIXED,
    },
    {
      code: component("const disarm = () => setArmed(false); if (on) disarm(); return { armed, disarm };"),
      errors: MIXED,
    },
    {
      // Functions that call each other end the walk.
      code: component(
        "function a() { setArmed(true); b(); } function b() { a(); } if (on) a(); return <button onClick={b} />;"
      ),
      errors: MIXED,
    },
    {
      code: component("if (on) setArmed(false); return () => setArmed(true);").replace(
        "= useState",
        "= React.useState<boolean>"
      ),
      errors: MIXED,
    },
  ],
});
