import { createRef, StrictMode, Suspense, use, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { render, settleScheduledWork } from "../../test/browser-render";
import { distinctSteps, hydrateStreamedPage } from "../../test/streamed-hydration";
import { Dialog } from "../components/dialog";
import { Popover } from "../components/popover";
import { ThemeScope } from "./theme-scope";
import { useResolvedPortalContainer } from "./theme-scope-container";

type Resolved = HTMLElement | null | undefined;

function Probe({
  container,
  onResolve,
}: {
  container?: HTMLElement | RefObject<HTMLElement | null> | undefined;
  onResolve: (resolved: Resolved) => void;
}): ReactNode {
  onResolve(useResolvedPortalContainer(container));
  return null;
}

function resolutions(node: (record: (resolved: Resolved) => void) => ReactNode): Resolved[] {
  const seen: Resolved[] = [];
  render(
    node((resolved) => {
      seen.push(resolved);
    })
  );
  return seen;
}

describe("useResolvedPortalContainer", () => {
  const target = document.createElement("div");

  it.each<{
    name: string;
    container: HTMLElement | RefObject<HTMLElement | null> | undefined;
    expected: Resolved;
  }>([
    { name: "returns an explicit element unchanged", container: target, expected: target },
    { name: "reads an explicit ref's current element", container: { current: target }, expected: target },
    {
      name: "waits with null while an explicit ref is still unattached",
      container: { current: null },
      expected: null,
    },
    {
      name: "leaves the primitive default in place when there is no scope and no container",
      container: undefined,
      expected: undefined,
    },
  ])("$name", ({ container, expected }) => {
    const seen = resolutions((record) => <Probe container={container} onResolve={record} />);
    expect(seen.at(-1)).toBe(expected);
  });

  it("falls back to the nearest ThemeScope element once it is attached", () => {
    const seen = resolutions((record) => (
      <ThemeScope theme={{ identity: "neutral", brand: "fkas", segment: "private" }}>
        <Probe onResolve={record} />
      </ThemeScope>
    ));
    expect(seen[0]).toBeNull();
    const resolved = seen.at(-1);
    if (!(resolved instanceof HTMLElement)) {
      throw new Error("expected the scope element");
    }
    expect(resolved.getAttribute("data-theme-brand")).toBe("fkas");
  });

  it("reports a ref's element after commit without a host rerender", async () => {
    function Host({ onResolve }: { onResolve: (resolved: Resolved) => void }): ReactNode {
      const ref = useRef<HTMLElement | null>(null);
      return (
        <>
          <section ref={ref} aria-label="Portal host" />
          <Probe container={ref} onResolve={onResolve} />
        </>
      );
    }
    const seen: Resolved[] = [];
    render(
      <Host
        onResolve={(resolved) => {
          seen.push(resolved);
        }}
      />
    );
    expect(seen[0]).toBeNull();
    await expect.poll(() => seen.at(-1)).toBeInstanceOf(HTMLElement);
  });
});

describe("an explicit ref whose element attaches later", () => {
  it("shows an open popover in the element once it mounts, and in the one that replaces it, without a render of the popover", async () => {
    let showPanel: (name: string) => void = () => undefined;
    // The panel holds its own state, as one that loads its data does, so only it renders again.
    function Panel({ target }: { target: RefObject<HTMLElement | null> }): ReactNode {
      const [name, setName] = useState<string | null>(null);
      useLayoutEffect(() => {
        showPanel = setName;
      }, []);
      return name === null ? <p>Loading</p> : <section key={name} ref={target} aria-label={name} />;
    }
    function Host(): ReactNode {
      const ref = useRef<HTMLElement | null>(null);
      return (
        <>
          <Popover.Root>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Content container={ref}>
              <Popover.Title>Details</Popover.Title>
            </Popover.Content>
          </Popover.Root>
          <Panel target={ref} />
        </>
      );
    }
    render(<Host />);
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settleScheduledWork();
    expect(page.getByRole("dialog").elements()).toHaveLength(0);

    for (const name of ["First panel", "Second panel"]) {
      showPanel(name);
      await expect
        .element(page.getByRole("region", { name }).getByRole("dialog", { name: "Details" }))
        .toBeVisible();
    }
  });

  it("reads the ref after a commit inside a shadow root", async () => {
    const seen: Resolved[] = [];
    const host = document.createElement("div");
    document.body.append(host);
    const shadow = host.attachShadow({ mode: "open" });
    const root = createRoot(shadow);
    onTestFinished(() => {
      flushSync(() => {
        root.unmount();
      });
      host.remove();
    });
    const ref = createRef<HTMLElement>();
    const renderPanel = (panel: ReactNode) => {
      flushSync(() => {
        root.render(
          <>
            <Probe
              container={ref}
              onResolve={(resolved) => {
                seen.push(resolved);
              }}
            />
            {panel}
          </>
        );
      });
    };
    renderPanel(null);
    await settleScheduledWork();
    expect(seen.at(-1)).toBeNull();

    renderPanel(<section ref={ref} />);
    await expect.poll(() => seen.at(-1)).toBe(shadow.querySelector("section"));
  });

  it("leaves no closed dialog in the container when the dialog closed while the container was missing", async () => {
    let closeAndShowPanel: () => void = () => undefined;
    function Host(): ReactNode {
      const ref = useRef<HTMLElement | null>(null);
      const [open, setOpen] = useState(false);
      const [shown, setShown] = useState(false);
      useLayoutEffect(() => {
        closeAndShowPanel = () => {
          setOpen(false);
          setShown(true);
        };
      }, []);
      // Saving reloads the panel, which removes the dialog's container as the dialog closes.
      const save = () => {
        setOpen(false);
        setShown(false);
      };
      return (
        <>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Content container={ref} showCloseButton={false}>
              <Dialog.Title>Details</Dialog.Title>
              <button type="button" onClick={save}>
                Save
              </button>
            </Dialog.Content>
          </Dialog.Root>
          {shown ? <section ref={ref} aria-label="Panel" /> : <p>Loading</p>}
        </>
      );
    }
    // The dialog may take a few frames to finish closing. One left behind stays for good.
    const expectNoDialogOnceLoaded = async () => {
      await settleScheduledWork();
      closeAndShowPanel();
      await expect.element(page.getByRole("region", { name: "Panel" })).toBeInTheDocument();
      await settleScheduledWork();
      await expect.poll(() => page.getByRole("dialog").elements()).toEqual([]);
    };
    const { unmount } = render(<Host />);
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await userEvent.keyboard("{Escape}");
    await expectNoDialogOnceLoaded();

    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await expect.element(page.getByRole("button", { name: "Save" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expectNoDialogOnceLoaded();

    // A new page, whose dialog is still open when one update closes it and first shows the panel.
    unmount();
    render(<Host />);
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await expectNoDialogOnceLoaded();
  });
});

const scopeTheme = { identity: "neutral", brand: "fkas", segment: "private" } as const;

function scopeElements(seen: Resolved[]): HTMLElement[] {
  return seen.filter((resolved): resolved is HTMLElement => resolved instanceof HTMLElement);
}

/** Everything recorded from the first attached element on, which must never fall back to null. */
function afterFirstAttach(seen: Resolved[]): Resolved[] {
  return seen.slice(seen.findIndex((resolved) => resolved instanceof HTMLElement));
}

function SuspendOn({ pending }: { pending: Promise<void> | undefined }): ReactNode {
  if (pending !== undefined) {
    use(pending);
  }
  return null;
}

/** A promise that keeps shown content suspended, hidden behind its fallback, until `reveal`. */
function suspension() {
  let reveal: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    reveal = resolve;
  });
  return { pending, reveal };
}

describe("ThemeScope's container across a streamed Suspense boundary", () => {
  it("hydrates an overlay that streams in after the scope attached as the server rendered it", async () => {
    const committed: string[] = [];
    function StreamedOverlay() {
      const resolved = useResolvedPortalContainer();
      const output = useRef<HTMLElement>(null);
      useLayoutEffect(() => {
        committed.push(output.current?.textContent ?? "");
      });
      return <strong ref={output}>{resolved instanceof HTMLElement ? "in scope" : "waiting"}</strong>;
    }
    const streamed = await hydrateStreamedPage(
      (boundary) => <ThemeScope theme={scopeTheme}>{boundary}</ThemeScope>,
      <StreamedOverlay />
    );
    await settleScheduledWork();

    await streamed.finishStreaming();

    await expect.poll(() => distinctSteps(committed)).toEqual(["waiting", "in scope"]);
    expect(streamed.recoverableErrors).toEqual([]);
  });
});

describe("an explicit ref whose element hydrates later", () => {
  it("shows a popover opened before the container's boundary hydrates", async () => {
    const ref = createRef<HTMLElement>();
    const streamed = await hydrateStreamedPage(
      (boundary) => (
        <>
          <Popover.Root>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Content container={ref}>
              <Popover.Title>Details</Popover.Title>
            </Popover.Content>
          </Popover.Root>
          {boundary}
        </>
      ),
      <section ref={ref} aria-label="Panel" />
    );
    await settleScheduledWork();
    await userEvent.click(page.getByRole("button", { name: "Open" }));
    await settleScheduledWork();

    await streamed.finishStreaming();

    await expect
      .element(page.getByRole("region", { name: "Panel" }).getByRole("dialog", { name: "Details" }))
      .toBeVisible();
    expect(streamed.recoverableErrors).toEqual([]);
  });
});

describe("ThemeScope's container across a Suspense hide and reveal", () => {
  it("keeps the same element and an open overlay in it while the boundary hides and reveals", async () => {
    const seen: Resolved[] = [];
    const record = (resolved: Resolved) => {
      seen.push(resolved);
    };
    const tree = (pending?: Promise<void>) => (
      <Suspense fallback={<span>Hidden</span>}>
        <ThemeScope theme={scopeTheme}>
          <Probe onResolve={record} />
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Content>
              <Popover.Title>Scoped popup</Popover.Title>
            </Popover.Content>
          </Popover.Root>
          <SuspendOn pending={pending} />
        </ThemeScope>
      </Suspense>
    );
    const { host, rerender } = render(tree());
    const scope = host.querySelector("[data-theme-brand]");
    await expect.poll(() => seen.at(-1)).toBe(scope);
    const popup = page.getByRole("dialog", { name: "Scoped popup" });
    await expect.element(popup).toBeVisible();

    const { pending, reveal } = suspension();
    // A non-transition update that suspends shown content hides it behind the fallback.
    rerender(tree(pending));
    await expect.element(page.getByText("Hidden")).toBeVisible();
    await settleScheduledWork();
    reveal();
    await expect.element(page.getByText("Hidden")).not.toBeInTheDocument();
    await expect.element(popup).toBeVisible();
    await settleScheduledWork();

    expect(afterFirstAttach(seen)).not.toContain(null);
    expect(new Set(scopeElements(seen))).toEqual(new Set([scope]));
    expect(host.querySelector("[data-theme-brand]")).toBe(scope);
    expect(scope?.contains(popup.element())).toBe(true);
  });
});

describe("an explicit ref's element across a Suspense hide and reveal", () => {
  it("stays the target while hidden, when the overlay renders meanwhile", async () => {
    const seen: Resolved[] = [];
    const ref = createRef<HTMLElement>();
    const tree = (pending?: Promise<void>) => (
      <>
        <Suspense fallback={<span>Hidden</span>}>
          <section ref={ref} />
          <SuspendOn pending={pending} />
        </Suspense>
        <Probe
          container={ref}
          onResolve={(resolved) => {
            seen.push(resolved);
          }}
        />
      </>
    );
    const { host, rerender } = render(tree());
    const section = host.querySelector("section");
    await expect.poll(() => seen.at(-1)).toBe(section);

    const { pending, reveal } = suspension();
    rerender(tree(pending));
    await expect.element(page.getByText("Hidden")).toBeVisible();
    // React has cleared the ref by now, so this render of the overlay finds it empty.
    expect(ref.current).toBeNull();
    rerender(tree(pending));
    await settleScheduledWork();
    reveal();
    await expect.element(page.getByText("Hidden")).not.toBeInTheDocument();
    await settleScheduledWork();

    expect(new Set(afterFirstAttach(seen))).toEqual(new Set([section]));
  });
});

describe("ThemeScope's container lifecycle", () => {
  it("still attaches and cleans up a caller's ref", () => {
    const calls: string[] = [];
    const objectRef = createRef<HTMLDivElement>();
    const { host, unmount } = render(
      <>
        <ThemeScope
          theme={scopeTheme}
          ref={(node) => {
            calls.push(`attach ${node?.tagName ?? "null"}`);
            return () => {
              calls.push("cleanup");
            };
          }}
        />
        <ThemeScope theme={scopeTheme} ref={objectRef} />
      </>
    );
    expect(calls).toEqual(["attach DIV"]);
    expect(objectRef.current).toBe(host.querySelectorAll("[data-theme-brand]")[1]);

    unmount();

    expect(calls).toEqual(["attach DIV", "cleanup"]);
    expect(objectRef.current).toBeNull();
  });

  it.each<{ name: string; inDocument: boolean }>([
    { name: "in the document", inDocument: true },
    // isConnected is false throughout, so only the reattach may cancel the detach.
    { name: "outside the document", inDocument: false },
  ])("keeps one element through StrictMode's double attach in a root $name", async ({ inDocument }) => {
    const seen: Resolved[] = [];
    const host = document.createElement("div");
    if (inDocument) {
      document.body.append(host);
    }
    const root = createRoot(host);
    try {
      flushSync(() => {
        root.render(
          <StrictMode>
            <ThemeScope theme={scopeTheme}>
              <Probe
                onResolve={(resolved) => {
                  seen.push(resolved);
                }}
              />
            </ThemeScope>
          </StrictMode>
        );
      });
      const scope = host.querySelector("[data-theme-brand]");
      await expect.poll(() => seen.at(-1)).toBe(scope);
      await settleScheduledWork();

      expect(afterFirstAttach(seen)).not.toContain(null);
      expect(new Set(scopeElements(seen))).toEqual(new Set([scope]));
    } finally {
      flushSync(() => {
        root.unmount();
      });
      host.remove();
    }
  });
});
