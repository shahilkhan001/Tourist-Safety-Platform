'use client';

import { useRouter } from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  destinationForAccount,
  resolveSignedInAccount,
} from '@/lib/api/accounts';
import { PasswordVisibilityButton } from '@/components/auth/password-visibility-button';
import {
  isPlausibleEmailAddress,
  suggestCommonEmailAddress,
} from '@/lib/auth/email-validation';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

const passwordRules = [
  {
    id: 'length',
    label: 'At least 12 characters',
    test: (password: string) => password.length >= 12,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter',
    test: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter',
    test: (password: string) => /[a-z]/.test(password),
  },
  {
    id: 'number',
    label: 'At least one number',
    test: (password: string) => /\d/.test(password),
  },
  {
    id: 'symbol',
    label: 'At least one symbol',
    test: (password: string) =>
      /[^A-Za-z0-9]/.test(password),
  },
] as const;

function passwordMeetsRequirements(
  password: string,
): boolean {
  return passwordRules.every((rule) =>
    rule.test(password),
  );
}

export function RegisterForm() {
  const router = useRouter();

  const [pending, setPending] = useState(false);
  const [message, setMessage] =
    useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] =
    useState(false);

  const emailSuggestion =
    emailTouched
      ? suggestCommonEmailAddress(email)
      : null;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] =
    useState('');
  const [showPassword, setShowPassword] =
    useState(false);
  const [
    showPasswordConfirmation,
    setShowPasswordConfirmation,
  ] = useState(false);

  const requirementStates = passwordRules.map(
    (rule) => ({
      ...rule,
      met: rule.test(password),
    }),
  );

  const passwordValid =
    passwordMeetsRequirements(password);

  const showRequirements =
    password.length > 0 && !passwordValid;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const email = String(
      form.get('email') ?? '',
    ).trim();
    const submittedPassword = String(
      form.get('password') ?? '',
    );
    const submittedConfirmation = String(
      form.get('passwordConfirmation') ?? '',
    );

    if (!isPlausibleEmailAddress(email)) {
      setEmailTouched(true);
      setMessage(
        'Enter a valid email address before creating the account.',
      );
      return;
    }

    if (
      !passwordMeetsRequirements(
        submittedPassword,
      )
    ) {
      setMessage(
        'Choose a password that meets all password requirements.',
      );
      return;
    }

    if (
      submittedPassword !== submittedConfirmation
    ) {
      setMessage(
        'The two password entries do not match.',
      );
      return;
    }

    const client = getBrowserSupabaseClient();

    if (!client) {
      setMessage(
        'Authentication is not configured for this environment.',
      );
      return;
    }

    setPending(true);

    try {
      const { data, error } =
        await client.auth.signUp({
          email,
          password: submittedPassword,
          options: {
            emailRedirectTo:
              window.location.origin +
              '/auth/confirm?flow=signup',
          },
        });

      if (error) {
        setMessage(
          'Unable to create the account. Check the supplied details and try again.',
        );
        return;
      }

      window.sessionStorage.setItem(
        'tourist-safety:pending-signup-email',
        email,
      );

      /*
       * Email confirmation is enabled for this project, so the
       * normal path has no session until the email is confirmed.
       * This fallback remains correct if that provider setting is
       * deliberately changed in another environment.
       */
      if (data.session?.access_token) {
        try {
          const account =
            await resolveSignedInAccount(
              data.session.access_token,
            );

          const destination =
            destinationForAccount(account);

          if (destination) {
            router.replace(destination);
            router.refresh();
            return;
          }
        } catch {
          await client.auth.signOut();

          setMessage(
            'The identity was created, but the application account could not be initialized.',
          );
          return;
        }
      }

      router.push('/auth/check-email');
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="auth-form"
      onSubmit={handleSubmit}
    >
      <div className="form-field">
        <label htmlFor="register-email">
          Email address
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
          value={email}
          aria-invalid={
            emailTouched &&
            !isPlausibleEmailAddress(email)
          }
          aria-describedby={
            emailTouched &&
            !isPlausibleEmailAddress(email)
              ? 'register-email-error'
              : undefined
          }
          onChange={(event) =>
            setEmail(event.currentTarget.value)
          }
          onBlur={() => setEmailTouched(true)}
        />

        {emailTouched &&
        email.length > 0 &&
        !isPlausibleEmailAddress(email) ? (
          <p
            id="register-email-error"
            className="field-validation field-validation--error"
          >
            Enter a valid email address, for example
            name@example.com.
          </p>
        ) : null}

        {emailSuggestion ? (
          <div
            id="register-email-suggestion"
            className="email-suggestion"
            role="status"
          >
            <span>
              Did you mean{' '}
              <strong>{emailSuggestion}</strong>?
            </span>

            <button
              type="button"
              onClick={() => {
                setEmail(emailSuggestion);
                setEmailTouched(true);
                setMessage(null);
              }}
            >
              Use this address
            </button>
          </div>
        ) : null}
      </div>

      <div className="form-field">
        <label htmlFor="register-password">
          Password
        </label>

        <div className="password-input">
          <input
            id="register-password"
            name="password"
            type={
              showPassword
                ? 'text'
                : 'password'
            }
            autoComplete="new-password"
            minLength={12}
            required
            value={password}
            aria-describedby={
              showRequirements
                ? 'register-password-requirements'
                : undefined
            }
            onChange={(event) =>
              setPassword(
                event.currentTarget.value,
              )
            }
          />

          <PasswordVisibilityButton
            visible={showPassword}
            inputId="register-password"
            onToggle={() =>
              setShowPassword(
                (current) => !current,
              )
            }
          />
        </div>

        {showRequirements ? (
          <ul
            id="register-password-requirements"
            className="password-requirements"
            aria-label="Password requirements"
          >
            {requirementStates.map((rule) => (
              <li
                key={rule.id}
                className={
                  rule.met
                    ? 'password-requirement password-requirement--met'
                    : 'password-requirement password-requirement--unmet'
                }
              >
                <span
                  className="password-requirement__icon"
                  aria-hidden="true"
                >
                  {rule.met ? '✓' : '×'}
                </span>

                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="form-field">
        <label htmlFor="register-password-confirmation">
          Confirm password
        </label>

        <div className="password-input">
          <input
            id="register-password-confirmation"
            name="passwordConfirmation"
            type={
              showPasswordConfirmation
                ? 'text'
                : 'password'
            }
            autoComplete="new-password"
            minLength={12}
            required
            value={confirmation}
            onChange={(event) =>
              setConfirmation(
                event.currentTarget.value,
              )
            }
          />

          <PasswordVisibilityButton
            visible={showPasswordConfirmation}
            inputId="register-password-confirmation"
            onToggle={() =>
              setShowPasswordConfirmation(
                (current) => !current,
              )
            }
          />
        </div>
      </div>

      {message ? (
        <div
          className="form-message form-message--error"
          role="alert"
        >
          {message}
        </div>
      ) : null}

      <button
        className="button button--primary auth-submit"
        type="submit"
        disabled={pending}
      >
        {pending
          ? 'Creating account…'
          : 'Create tourist account'}
      </button>
    </form>
  );
}
