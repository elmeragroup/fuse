import type { PhoneCountryCode, PhoneNumberCountry } from "./phone-engine";

/**
 * What `onCountryChange` tells a parent, as a reducer over observations of the field: the
 * country it shows, the country a proposal waiting for the parent would show, and the
 * controlled `countryCode`, each observation ordered by a version.
 *
 * The notice contract under a controlled `countryCode` follows. The field's current country is the
 * country of a proposal that waits for the parent, else the shown one. When the controlled `value`
 * already showed a proposal's number in the proposal's country as the proposal was made, the editor
 * keeps the proposal for adoption, and the shown country is current. A disagreement is a current
 * country that differs from `countryCode`, and that pair identifies it. The notices announce it
 * once, as it starts. It continues while the pair holds, such as when the parent's props show the
 * waiting proposal or a new proposal keeps its country. It ends when the current country is
 * `countryCode` again or another country, or when `countryCode` changes. A pair that starts again
 * after an end is announced again. Without a controlled country, a commit that shows another
 * country announces it.
 */

/** The field at one moment, as the notices read it. */
export type CountryObservation = {
  /**
   * Orders observations: a later state of the field has a greater version. An observation older
   * than one the notices took in is out of date and changes nothing.
   */
  readonly version: number;
  /** The controlled country, as the parent wrote it, or `undefined`. */
  readonly countryCode: PhoneCountryCode | undefined;
  /** The country the field shows. */
  readonly shown: Readonly<PhoneNumberCountry>;
  /** The country of a proposal that waits for the parent, or `null`. */
  readonly proposed: Readonly<PhoneNumberCountry> | null;
  /**
   * Whether the field already showed that proposal's number in the proposal's country when the
   * proposal was made, under a controlled `value` and a `countryCode` other than that country.
   * The editor keeps such a proposal for adoption, and the notices read the shown country as the
   * current one.
   */
  readonly alreadyShown: boolean;
};

/** What `onCountryChange` has told the parent. It is plain data, so a renderer can store it. */
export type CountryNotices = {
  /** The country the last commit showed. */
  readonly shown: PhoneCountryCode;
  /** The ongoing disagreement as `countryCode` and the current country, or `null`. */
  readonly disagreement: string | null;
  /** The version of the newest observation the notices took in. */
  readonly version: number;
};

/** The notices after one observation, and the country it announces. */
export type CountryStep = {
  /** The notices after the observation. */
  readonly notices: CountryNotices;
  /** The country to announce, or `null`. */
  readonly country: Readonly<PhoneNumberCountry> | null;
};

function step(
  notices: CountryNotices,
  { version, countryCode, shown, proposed, alreadyShown }: CountryObservation,
  moment: "publish" | "commit"
): CountryStep {
  // An observation older than one the notices took in, as the first commit's passive effect
  // after hydration proposed a typed number from its layout effect, tells the parent nothing
  // new and must not undo what the newer one announced.
  if (version < notices.version) return { notices, country: null };
  const shownAfter = moment === "commit" ? shown.code : notices.shown;
  if (countryCode === undefined) {
    const changed = moment === "commit" && shown.code !== notices.shown;
    return { notices: { shown: shownAfter, disagreement: null, version }, country: changed ? shown : null };
  }
  const current = proposed !== null && !alreadyShown ? proposed : shown;
  const disagreement = current.code === countryCode ? null : `${countryCode}>${current.code}`;
  const starts = disagreement !== null && disagreement !== notices.disagreement;
  return { notices: { shown: shownAfter, disagreement, version }, country: starts ? current : null };
}

/**
 * The notices of a field before its first commit, which has announced nothing.
 *
 * @param first - The field's first state.
 * @returns The notices that hold the country the first state shows.
 */
export function startCountryNotices(first: CountryObservation): CountryNotices {
  return { shown: first.shown.code, disagreement: null, version: first.version };
}

/**
 * The notices after a transition proposes, and the country it announces: the proposal's country,
 * when it starts a disagreement.
 *
 * @param notices - What the field has told the parent so far.
 * @param observation - The field after the transition.
 * @returns The next notices and the country to announce, or `null`.
 */
export function publishCountry(notices: CountryNotices, observation: CountryObservation): CountryStep {
  return step(notices, observation, "publish");
}

/**
 * The notices after a commit, and the country it announces. A code the parent just set, which the
 * field then shows, never announces.
 *
 * @param notices - What the field has told the parent so far.
 * @param observation - The field the commit shows.
 * @returns The next notices and the country to announce, or `null`.
 */
export function commitCountry(notices: CountryNotices, observation: CountryObservation): CountryStep {
  return step(notices, observation, "commit");
}

/**
 * What `onCountryChange` hears from one field, observation by observation. Each call takes the
 * observation in before it returns, so a parent that commits synchronously inside the callback
 * the caller then runs finds it already taken in.
 */
export type CountryAnnouncer = {
  /**
   * The country a transition announces as it proposes: the proposal's country, when it starts a
   * disagreement.
   */
  readonly publish: (observation: CountryObservation) => Readonly<PhoneNumberCountry> | null;
  /**
   * The country a commit announces. A code the parent just set, which the field then shows, never
   * announces.
   */
  readonly commit: (observation: CountryObservation) => Readonly<PhoneNumberCountry> | null;
};

/**
 * The announcer for a field, before its first commit, which has announced nothing.
 *
 * @param first - The field's first state.
 * @returns An announcer that holds the country the first state shows.
 */
export function createCountryAnnouncer(first: CountryObservation): CountryAnnouncer {
  let notices = startCountryNotices(first);
  const take = (next: CountryStep) => {
    notices = next.notices;
    return next.country;
  };
  return {
    publish: (observation) => take(publishCountry(notices, observation)),
    commit: (observation) => take(commitCountry(notices, observation)),
  };
}
