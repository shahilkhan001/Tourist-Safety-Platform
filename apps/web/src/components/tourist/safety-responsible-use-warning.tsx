'use client';

import {
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  TOURIST_SAFETY_WARNING_ACK_KEY,
} from '@/lib/auth/tourist-safety-warning';

function subscribeToSafetyWarningAcknowledgement(
  onStoreChange: () => void,
) {
  window.addEventListener(
    'storage',
    onStoreChange,
  );

  return () => {
    window.removeEventListener(
      'storage',
      onStoreChange,
    );
  };
}

function getSafetyWarningAcknowledgement() {
  try {
    return (
      window.sessionStorage.getItem(
        TOURIST_SAFETY_WARNING_ACK_KEY,
      ) === 'true'
    );
  } catch {
    return false;
  }
}

function getServerSafetyWarningAcknowledgement() {
  /*
   * Keep the warning hidden during server rendering, then
   * reconcile against this browser session after hydration.
   */
  return true;
}

export function SafetyResponsibleUseWarning() {
  const acknowledged =
    useSyncExternalStore(
      subscribeToSafetyWarningAcknowledgement,
      getSafetyWarningAcknowledgement,
      getServerSafetyWarningAcknowledgement,
    );

  const [
    dismissedLocally,
    setDismissedLocally,
  ] = useState(false);

  const [agreed, setAgreed] =
    useState(false);

  const visible =
    !acknowledged &&
    !dismissedLocally;

  useEffect(() => {
    if (!visible) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow =
      'hidden';

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [visible]);

  function acknowledge() {
    if (!agreed) {
      return;
    }

    try {
      window.sessionStorage.setItem(
        TOURIST_SAFETY_WARNING_ACK_KEY,
        'true',
      );
    } catch {
      /*
       * Storage is an enhancement here; agreement still
       * closes the currently mounted warning.
       */
    }

    setDismissedLocally(true);
  }

  if (!visible) {
    return null;
  }

  return (
    <div
      className="tourist-safety-warning__backdrop"
      role="presentation"
    >
      <section
        className="tourist-safety-warning"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tourist-safety-warning-title"
        aria-describedby="tourist-safety-warning-description"
      >
        <div
          className="tourist-safety-warning__visual"
          aria-hidden="true"
        />

        <div className="tourist-safety-warning__content">
          <span className="tourist-safety-warning__eyebrow">
            Before using safety features
          </span>

          <h2 id="tourist-safety-warning-title">
            Safety &amp; Responsible Use
          </h2>

          <p className="tourist-safety-warning__intro">
            Use safety features only when you genuinely
            need help.
          </p>

          <div
            id="tourist-safety-warning-description"
            className="tourist-safety-warning__notice"
          >
            <div
              className="tourist-safety-warning__shield"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                focusable="false"
              >
                <path
                  d="M12 3.1c2.1 1.8 4.4 2.8 6.8 3.1v5.1c0 4.6-2.6 7.9-6.8 9.6-4.2-1.7-6.8-5-6.8-9.6V6.2C7.6 5.9 9.9 4.9 12 3.1Z"
                />
              </svg>
            </div>

            <div className="tourist-safety-warning__notice-body">
              <span className="tourist-safety-warning__notice-title">
                Safety notice
              </span>

              <p>
                Knowingly sending false SOS reports or
                using safety features in an abusive or
                inappropriate way may lead to account
                restrictions.
              </p>

              <div
                className="tourist-safety-warning__notice-divider"
                aria-hidden="true"
              />

              <p>
                This platform supports safety monitoring
                and coordination. It does not replace
                police, medical, fire, rescue, or other
                emergency authorities.
              </p>
            </div>
          </div>

          <label className="tourist-safety-warning__agreement">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => {
                setAgreed(
                  event.currentTarget.checked,
                );
              }}
            />

            <span>
              I understand and agree to use the safety
              features responsibly.
            </span>
          </label>

          <button
            type="button"
            className="tourist-safety-warning__agree"
            disabled={!agreed}
            onClick={acknowledge}
          >
            Agree
          </button>
        </div>
      </section>
    </div>
  );
}
