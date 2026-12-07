import { useMemo } from "react";
import type { ReactElement } from "react";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Toast } from "@elmeragroup/fuse/toast";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TOAST_ACTION, TOAST_STACK } from "../effect/toast";
import { renderIn } from "../render-in";

// React Fuse drawing the toast stack of `../effect/toast.ts`.

function ToastOracle(): ReactElement {
  const manager = useMemo(() => Toast.createToastManager(), []);
  const post = () => {
    for (const toast of TOAST_STACK)
      manager.add({
        ...toast,
        actionProps: toast.id === "failed" ? { children: TOAST_ACTION } : undefined,
      });
  };
  return withLocale(
    "en-US",
    <Toast.Provider toastManager={manager} timeout={0}>
      {/* A block, as the Effect fixture's poster sits in the view's <div>. */}
      <div>
        <button type="button" onClick={post}>
          Post
        </button>
      </div>
      <Toast.Viewport />
    </Toast.Provider>
  );
}

/**
 * Renders React Fuse's toasts with a "Post" button that adds `TOAST_STACK`, as `mountToast` draws
 * the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderToastOracle = (theme: ThemeInput = fkasPrivate) => renderIn(<ToastOracle />, theme);
