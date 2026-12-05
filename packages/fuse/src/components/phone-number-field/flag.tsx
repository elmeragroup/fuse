import type { PhoneCountryCode } from "@elmeragroup/fuse-core/components/phone-number-field/phone-engine";
import {
  phoneFlagBoxClass,
  phoneFlagImageClass,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-number-field-classes";

import { flagAssets } from "../../flags";

export type FlagProps = {
  country: PhoneCountryCode;
};

/**
 * A decorative packaged flag image. It accepts only codes that exist in both libphonenumber and
 * `flagAssets`.
 */
export function Flag({ country }: FlagProps) {
  return (
    <span className={phoneFlagBoxClass}>
      <img
        src={flagAssets[country]}
        alt=""
        aria-hidden="true"
        width={20}
        height={15}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={phoneFlagImageClass}
      />
    </span>
  );
}

Flag.displayName = "Flag";
